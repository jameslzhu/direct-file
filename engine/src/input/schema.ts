import { isMap, isScalar, isSeq, parseDocument } from 'yaml';
import { requireSupportedTaxYear } from '../taxYear.js';
import type { TaxYear } from '../taxYear.js';

export interface W2Input {
  employer: string;
  wages: number;
  federalWithholding: number;
  socialSecurityWages: number;
  medicareWages: number;
}

export const answerDefaults = {
  canBeClaimed: false,
  isBlind: false,
  hasForeignAccounts: false,
  isForeignTrustsGrantor: false,
  hasForeignTrustsTransactions: false,
  hadStudentLoanInterestPayments: false,
  hasCdccCarryoverAmountFromPriorTaxYear: false,
  wasK12Educators: 'neither',
  hasInterestReports: false,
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
  answers?: Partial<Record<Exclude<AnswerName, 'wasK12Educators'>, boolean>> & {
    wasK12Educators?: 'neither' | 'tpDid';
  };
}

const collectionAnswers = [
  'hasInterestReports', 'hasForm1099Gs', 'hasSocialSecurityReports', 'hasFamilyAndHousehold',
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

function parseAnswers(node: unknown, taxYear: TaxYear): NonNullable<ReturnInput['answers']> {
  const entries = mapping(node, 'answers', Object.keys(answerDefaults));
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

export function parseReturn(yamlText: string): ReturnInput {
  const document = parseDocument(yamlText);
  const issue = document.errors[0] ?? document.warnings[0];
  if (issue) throw issue;

  const input = mapping(document.contents, '', ['taxYear', 'filingStatus', 'filer', 'w2s', 'answers']);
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

  const answers = input.has('answers') ? parseAnswers(input.get('answers', true), taxYear) : undefined;
  return { taxYear, filingStatus, filer: { dateOfBirth, tin }, w2s, answers };
}
