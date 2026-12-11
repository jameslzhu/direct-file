import { isMap, isScalar, isSeq, parseDocument } from 'yaml';
import { loadDictionary } from '../dictionary.js';
import { buildGraph, readFact } from '../graph.js';
import { requireSupportedTaxYear } from '../taxYear.js';
import type { TaxYear } from '../taxYear.js';

export interface W2Input {
  employer: string;
  wages: number;
  federalWithholding: number;
  socialSecurityWages: number;
  medicareWages: number;
}

export const interestBoxFacts = {
  interest: 'writable1099Amount',
  earlyWithdrawalPenalty: 'writableEarlyWithdrawlPenaltyAmount',
  treasuryInterest: 'writableInterestOnGovernmentBonds',
  federalWithholding: 'writableTaxWithheld',
  foreignTaxPaid: 'writableForeignTaxPaid',
  taxExemptInterest: 'writableTaxExemptInterest',
  privateActivityBondInterest: 'writableSpecifiedPrivateActivityBondInterest',
} as const;

export const dividendBoxFacts = {
  ordinaryDividends: 'writableOrdinaryDividends',
  qualifiedDividends: 'writableQualifiedDividends',
  capitalGainDistributions: 'writableCapitalGainDistributions',
  unrecapturedSection1250Gain: 'writableUnrecapturedSection1250Gain',
  collectiblesGain: 'writableCollectiblesGain',
  nondividendDistributions: 'writableNondividendDistributions',
  federalWithholding: 'writableFederalWithholding',
  section199ADividends: 'writableSection199ADividends',
  foreignTaxPaid: 'writableForeignTaxPaid',
  fatcaFilingRequired: 'writableFatcaFilingRequired',
  exemptInterestDividends: 'writableExemptInterestDividends',
} as const;

type InterestBoxes = keyof typeof interestBoxFacts;
type DividendBoxes = Exclude<keyof typeof dividendBoxFacts, 'fatcaFilingRequired'>;
type Statement<Box extends string> = { payer: string } & Record<Box, number>;
type Form1099Int = Statement<InterestBoxes>;
type Form1099Div = Statement<DividendBoxes> & { fatcaFilingRequired: boolean };

const unsupportedDividendBoxes = {
  section1202Gain: '2c',
  cashLiquidation: '9',
  noncashLiquidation: '10',
  privateActivityBondInterestDividends: '13',
};

export const answerDefaults = {
  canBeClaimed: false,
  isBlind: false,
  hasForeignAccounts: false,
  isForeignTrustsGrantor: false,
  hasForeignTrustsTransactions: false,
  hadStudentLoanInterestPayments: false,
  hasCdccCarryoverAmountFromPriorTaxYear: false,
  wasK12Educators: 'neither',
  hasForm1099Gs: false,
  hasSocialSecurityReports: false,
  hasFamilyAndHousehold: false,
} satisfies Record<string, boolean | string>;

export type AnswerName = keyof typeof answerDefaults;

export interface ReturnInput {
  taxYear: TaxYear;
  filingStatus: 'single';
  filer: { dateOfBirth: string; tin: string };
  w2s: W2Input[];
  form1099Ints?: Form1099Int[];
  form1099Divs?: Form1099Div[];
  answers?: Partial<Record<Exclude<AnswerName, 'wasK12Educators'>, boolean>> & {
    wasK12Educators?: 'neither' | 'tpDid';
  };
}

const collectionAnswers = [
  'hasForm1099Gs', 'hasSocialSecurityReports', 'hasFamilyAndHousehold',
];

function mapping(node: unknown, path: string, allowed: readonly string[]) {
  if (!isMap(node)) throw new Error(`${path || 'return'} must be a mapping`);
  for (const { key } of node.items) {
    if (!isScalar(key) || typeof key.value !== 'string') {
      throw new Error(`${path || 'return'} must use string keys`);
    }
    if (!allowed.includes(key.value)) {
      throw new Error(`Unknown field '${path ? `${path}.` : ''}${key.value}'`);
    }
  }
  return node;
}

function amount(node: unknown, field: string): number {
  const maxAmount = 100_000_000_000;
  if (!isScalar(node) || node.type !== 'PLAIN' || typeof node.value !== 'number' ||
      node.format === 'OCT' || !/^\d+(\.\d{1,2})?$/.test(node.source ?? '') || Number(node.source) !== node.value) {
    throw new Error(`${field} must be a plain nonnegative decimal number with up to two decimal places`);
  }
  if (node.value > maxAmount) throw new Error(`${field} must be at most 100,000,000,000`);
  return node.value;
}

function parseAnswers(node: unknown, taxYear: TaxYear, hasInterestReports: boolean): NonNullable<ReturnInput['answers']> {
  const entries = mapping(node, 'answers', [...Object.keys(answerDefaults), 'hasInterestReports']);
  if (entries.has('hasInterestReports') && entries.get('hasInterestReports') !== hasInterestReports) {
    throw new Error('answers.hasInterestReports must match whether form1099Ints contains any statements');
  }
  const answers: NonNullable<ReturnInput['answers']> = {};
  for (const name of Object.keys(answerDefaults) as AnswerName[]) {
    if (!entries.has(name)) continue;
    const value = entries.get(name);
    if (name === 'wasK12Educators') {
      if (value !== 'neither' && value !== 'tpDid') {
        throw new Error('answers.wasK12Educators must be neither or tpDid');
      }
      answers[name] = value;
    } else {
      if (typeof value !== 'boolean') throw new Error(`answers.${name} must be a boolean`);
      if (value && collectionAnswers.includes(name)) {
        throw new Error(`answers.${name}: true is not supported yet`);
      }
      answers[name] = value;
    }
  }
  if (taxYear === 2026) {
    if (answers.wasK12Educators === 'tpDid') {
      throw new Error('answers.wasK12Educators: tpDid is not supported for 2026 yet');
    }
    if (answers.hadStudentLoanInterestPayments === true) {
      throw new Error('answers.hadStudentLoanInterestPayments: true is not supported for 2026 yet');
    }
  }
  return answers;
}

function parseStatements<Box extends string, Parsed>(
  node: unknown,
  collection: string,
  boxes: readonly Box[],
  extraFields: readonly string[],
  finish: (statement: Statement<Box>, path: string, entry: ReturnType<typeof mapping>) => Parsed,
): Parsed[] {
  if (node === undefined) return [];
  if (!isSeq(node)) throw new Error(`${collection} must be a sequence`);
  return node.items.map((item, index) => {
    const path = `${collection}[${index}]`;
    const entry = mapping(item, path, ['payer', ...boxes, ...extraFields]);
    const payer = entry.get('payer');
    if (typeof payer !== 'string' || payer.trim() === '') {
      throw new Error(`${path}.payer must be a nonempty string`);
    }
    const amounts = {} as Record<Box, number>;
    for (const box of boxes) {
      amounts[box] = entry.has(box) ? amount(entry.get(box, true), `${path}.${box}`) : 0;
    }
    return finish({ payer, ...amounts }, path, entry);
  });
}

export function parseReturn(yamlText: string): ReturnInput {
  const document = parseDocument(yamlText);
  const issue = document.errors[0] ?? document.warnings[0];
  if (issue) throw issue;

  const input = mapping(document.contents, '', [
    'taxYear', 'filingStatus', 'filer', 'w2s', 'form1099Ints', 'form1099Divs', 'answers',
  ]);
  const yearNode = input.get('taxYear', true);
  const taxYear = requireSupportedTaxYear(isScalar(yearNode) ? yearNode.value : undefined);
  if (!isScalar(yearNode) || yearNode.source !== String(taxYear)) {
    throw new Error(`taxYear must be written as ${taxYear}`);
  }
  const filingStatus = input.get('filingStatus');
  if (filingStatus !== 'single') throw new Error('filingStatus must be single');

  const filer = mapping(input.get('filer', true), 'filer', ['dateOfBirth', 'tin']);
  const dateOfBirth = filer.get('dateOfBirth');
  const tin = filer.get('tin');
  if (typeof dateOfBirth !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth)) {
    throw new Error('filer.dateOfBirth must be a date in YYYY-MM-DD format');
  }
  const date = new Date(dateOfBirth);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== dateOfBirth) {
    throw new Error('filer.dateOfBirth must be a valid date');
  }
  if (typeof tin !== 'string' || !/^\d{9}$/.test(tin)) {
    throw new Error('filer.tin must be a quoted string of nine digits');
  }
  const w2Entries = input.get('w2s', true);
  if (!isSeq(w2Entries) || w2Entries.items.length === 0) {
    throw new Error('w2s must be a nonempty sequence');
  }

  const w2s = w2Entries.items.map((entry, index): W2Input => {
    const path = `w2s[${index}]`;
    const w2 = mapping(entry, path, ['employer', 'wages', 'federalWithholding', 'socialSecurityWages', 'medicareWages']);
    const employer = w2.get('employer');
    if (typeof employer !== 'string' || employer.trim() === '') {
      throw new Error(`${path}.employer must be a nonempty string`);
    }
    return {
      employer,
      wages: amount(w2.get('wages', true), `${path}.wages`),
      federalWithholding: amount(w2.get('federalWithholding', true), `${path}.federalWithholding`),
      socialSecurityWages: amount(w2.get('socialSecurityWages', true), `${path}.socialSecurityWages`),
      medicareWages: amount(w2.get('medicareWages', true), `${path}.medicareWages`),
    };
  });

  const interestBoxes = Object.keys(interestBoxFacts) as InterestBoxes[];
  const form1099Ints = parseStatements(input.get('form1099Ints', true), 'form1099Ints', interestBoxes, [],
    (statement) => statement);
  const dividendBoxes = (Object.keys(dividendBoxFacts) as (keyof typeof dividendBoxFacts)[])
    .filter((box) => box !== 'fatcaFilingRequired');
  const form1099Divs = parseStatements(
    input.get('form1099Divs', true), 'form1099Divs', dividendBoxes,
    ['fatcaFilingRequired', ...Object.keys(unsupportedDividendBoxes)],
    (statement, path, entry) => {
      if (statement.qualifiedDividends > statement.ordinaryDividends) {
        throw new Error(`${path} box 1b must not exceed box 1a`);
      }
      if (statement.unrecapturedSection1250Gain > 0) throw new Error(`${path} box 2b not supported until M3b`);
      if (statement.collectiblesGain > 0) throw new Error(`${path} box 2d not supported until M3b`);
      for (const [field, box] of Object.entries(unsupportedDividendBoxes)) {
        if (entry.has(field) && amount(entry.get(field, true), `${path}.${field}`) > 0) {
          throw new Error(`${path} box ${box} not supported`);
        }
      }
      const fatca = entry.has('fatcaFilingRequired') ? entry.get('fatcaFilingRequired') : false;
      if (typeof fatca !== 'boolean') throw new Error(`${path}.fatcaFilingRequired must be a boolean`);
      if (fatca) throw new Error(`${path}: FATCA filing (Form 8938) not supported`);
      return { ...statement, fatcaFilingRequired: fatca };
    },
  );
  // Keep the early single-filer input error in sync with /foreignTaxCreditDeMinimisSingle (IRC §904(j)).
  const foreignTaxElectionLimit = 30_000;
  const dividendForeignTax = form1099Divs.reduce((sum, form) => sum + Math.round(form.foreignTaxPaid * 100), 0);
  const interestForeignTax = form1099Ints.reduce((sum, form) => sum + Math.round(form.foreignTaxPaid * 100), 0);
  if (dividendForeignTax + interestForeignTax > foreignTaxElectionLimit) {
    const reportedBox = dividendForeignTax > 0 ? 'Form 1099-DIV box 7' : 'Form 1099-INT box 6';
    throw new Error(`${reportedBox}: total foreign tax exceeds $300. Form 1116 not supported`);
  }

  if (taxYear - date.getUTCFullYear() < 24) {
    const taxableInterest = form1099Ints.reduce((sum, form) =>
      sum + Math.round(form.interest * 100) + Math.round(form.treasuryInterest * 100), 0);
    const dividendsAndGains = form1099Divs.reduce((sum, form) =>
      sum + Math.round(form.ordinaryDividends * 100) + Math.round(form.capitalGainDistributions * 100), 0);
    const unearnedIncomeCents = taxableInterest + dividendsAndGains;
    if (unearnedIncomeCents > 0) {
      const constants = buildGraph(loadDictionary({ taxYear }), {});
      const threshold = readFact(constants, '/form8615UnearnedIncomeThreshold');
      if (!threshold.complete) throw new Error(`Missing Form 8615 unearned income threshold for ${taxYear}`);
      if (unearnedIncomeCents > Math.round(Number(threshold.value) * 100)) {
        throw new Error('Form 8615 (tax for certain children with unearned income) not supported');
      }
    }
  }

  const answers = input.has('answers')
    ? parseAnswers(input.get('answers', true), taxYear, form1099Ints.length > 0)
    : undefined;
  return { taxYear, filingStatus, filer: { dateOfBirth, tin }, w2s, form1099Ints, form1099Divs, answers };
}
