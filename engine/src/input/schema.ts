import { isMap, isScalar, isSeq, parseDocument } from 'yaml';
import { loadDictionary } from '../dictionary.js';
import { buildGraph, readFact, validateHsaScope, validateScheduleAScope } from '../graph.js';
import { DEFAULT_TAX_YEAR, requireSupportedTaxYear, schedule1ASeniorBirthDateCutoffs } from '../taxYear.js';
import type { TaxYear } from '../taxYear.js';
import { toPersister } from './toPersister.js';

export interface W2Input {
  employer: string;
  wages: number;
  federalWithholding: number;
  socialSecurityWages: number;
  medicareWages: number;
  medicareWithheld: number;
  stateWithholding?: number;
  box12W?: number;
}

type HsaInput = {
  coverage: 'selfOnly' | 'family';
  monthsCovered: number;
  coveredOnDecember1?: boolean;
  personalContributions: number;
  distributions: { gross: number; qualifiedExpenses: number }[];
};

type EstimatedPayment = { date: string; amount: number };
type Mortgage = { interest: number; points: number; outstandingPrincipal: number; originationDate: string };
type CharitableCash = { organization: string; amount: number; type: 'public' | 'daf' };
type CharitableNoncash = Pick<CharitableCash, 'organization' | 'type'> & {
  description: string;
  dateAcquired: string;
  dateGiven: string;
  fairMarketValue: number;
  basis: number;
  publiclyTraded: boolean;
};

export const scheduleATaxInputs = ['priorYearStateBalancePaid', 'realEstateTaxes', 'personalPropertyTaxes'] as const;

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
  privateActivityBondInterestDividends: 'writablePrivateActivityBondInterestDividends',
} as const;

type InterestBoxes = keyof typeof interestBoxFacts;
type DividendBoxes = Exclude<keyof typeof dividendBoxFacts, 'fatcaFilingRequired'>;
type Statement<Box extends string> = { payer: string } & Record<Box, number>;
type Form1099Int = Statement<InterestBoxes>;
type Form1099Div = Statement<DividendBoxes> & { fatcaFilingRequired: boolean };
type Form1099Q = Statement<'gross' | 'earnings' | 'basis'>;
export const rolloverDestinations = ['directTraditional', 'directRoth', 'sixtyDayTraditional', 'sixtyDayRoth'] as const;
type RolloverDestination = typeof rolloverDestinations[number];
type RetirementDistribution = {
  payer: string;
  date: string;
  code: 'G' | '1' | '7';
  gross: number;
  pretax: number;
  taxableAmount?: number;
  federalWithholding?: number;
  directPlan: number;
  sixtyDayPlan: number;
} & Record<RolloverDestination, number>;

export interface SaleLot {
  description: string;
  dateAcquired: string;
  dateSold: string;
  proceeds: number;
  reportedBasis: number | null;
  accruedMarketDiscount: number;
  washSaleDisallowed: number;
  term: 'short' | 'long';
  basisReportedToIrs: boolean;
  collectible: boolean;
  correctBasis?: number;
  sellingExpenses: number;
}

type Form1099B = { broker: string; lots: SaleLot[] };

const capitalLossFields = ['shortTermCapitalLoss', 'longTermCapitalLoss'] as const;
type CapitalLosses = Record<(typeof capitalLossFields)[number], number>;
const priorYearTaxFields = ['priorYearTax', 'priorYearAgi', 'priorYearReturn', 'citizenOrResidentAllPriorYear'] as const;
type PriorYearTax = {
  priorYearTax?: number;
  priorYearAgi?: number;
  priorYearReturn: 'filedFullYear' | 'notFiledOrShortYear';
  citizenOrResidentAllPriorYear?: boolean;
};
export const charityCategories = ['cash60', 'other50', 'capitalGain30'] as const;
export type CharityCategory = (typeof charityCategories)[number];
export interface CharitableCarryover {
  category: CharityCategory;
  contributionYear: number;
  amount: number;
}

export const charitableCarryoverYears = 5;
export function isEligibleCharitableCarryover(entry: CharitableCarryover, taxYear: TaxYear): boolean {
  return entry.amount > 0 && taxYear - entry.contributionYear <= charitableCarryoverYears;
}

export interface CarryoverFile {
  schemaVersion: 1;
  fromTaxYear: TaxYear;
  capitalLoss: { shortTerm: number; longTerm: number };
  charitable: CharitableCarryover[];
  priorYear: { tax: number; agi: number; returnStatus: PriorYearTax['priorYearReturn'] };
  afterTax401kBasis?: number;
  iraBasisAdded: number;
  notes: string[];
}

type CarryoverInput = CapitalLosses & Partial<PriorYearTax> & {
  charitable?: CharitableCarryover[];
  afterTax401kBasis?: number;
  iraBasisAdded?: number;
  notes?: string[];
};

export const missingForm2210Inputs = 'prior-year tax and AGI required for Form 2210 when a full-year return was filed';
export const missingPriorYearReturn = 'carryoverIn.priorYearReturn is required for Form 2210';
export const missingPriorYearResidency = 'carryoverIn.citizenOrResidentAllPriorYear is required when priorYearTax is zero';

const unsupportedDividendBoxes = {
  section1202Gain: '2c',
  cashLiquidation: '9',
  noncashLiquidation: '10',
};

export const answerDefaults = {
  canBeClaimed: false,
  isBlind: false,
  isStudent: false,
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
  electToItemize?: boolean;
  filer: { dateOfBirth: string; tin: string };
  w2s: W2Input[];
  hsa?: HsaInput;
  form8960Line9bOverride?: number;
  form1099Ints?: Form1099Int[];
  form1099Divs?: Form1099Div[];
  form1099Bs?: Form1099B[];
  retirementDistributions?: RetirementDistribution[];
  form1099Qs?: Form1099Q[];
  qualifiedEducationExpenses?: number;
  otherSales?: SaleLot[];
  carryoverIn?: CarryoverInput;
  afterTax401kBasisYearEnd?: number;
  stateEstimatedPayments?: EstimatedPayment[];
  federalEstimatedPayments?: EstimatedPayment[];
  returnFiledAndPaidDate?: string;
  priorYearStateBalancePaid?: number;
  realEstateTaxes?: number;
  personalPropertyTaxes?: number;
  mortgages?: Mortgage[];
  charitableCash?: CharitableCash[];
  charitableNoncash?: CharitableNoncash[];
  answers?: Partial<Record<Exclude<AnswerName, 'wasK12Educators'>, boolean>> & {
    wasK12Educators?: 'neither' | 'tpDid';
  };
}

const schedule1AInputs = ['qualifiedTips', 'qualifiedOvertime', 'carLoanInterest'] as const;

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

function amount(node: unknown, field: string, allowNegative = false): number {
  const maxAmount = 100_000_000_000;
  const format = allowNegative ? /^-?\d+(\.\d{1,2})?$/ : /^\d+(\.\d{1,2})?$/;
  if (!isScalar(node) || node.type !== 'PLAIN' || typeof node.value !== 'number' ||
      node.format === 'OCT' || !format.test(node.source ?? '') || Number(node.source) !== node.value) {
    throw new Error(`${field} must be a plain ${allowNegative ? '' : 'nonnegative '}decimal number with up to two decimal places`);
  }
  if (Math.abs(node.value) > maxAmount) {
    throw new Error(`${field} must be at most 100,000,000,000${allowNegative ? ' in absolute value' : ''}`);
  }
  return node.value;
}

function optionalAmount(entry: ReturnType<typeof mapping>, field: string, path: string): number {
  return entry.has(field) ? amount(entry.get(field, true), path) : 0;
}

function sequence<T>(node: unknown, path: string, parseItem: (item: unknown, path: string) => T): T[] {
  if (!isSeq(node)) throw new Error(`${path} must be a sequence`);
  return node.items.map((item, index) => parseItem(item, `${path}[${index}]`));
}

function parseRetirementDistribution(item: unknown, path: string): RetirementDistribution {
  const entry = mapping(item, path, [
    'payer', 'gross', 'pretax', 'afterTaxBasis', 'taxableAmount', 'code', 'destinations', 'age', 'date', 'federalWithholding',
    'iraBasis', 'iraSepSimple', 'designatedRoth',
  ]);
  if (entry.has('age')) throw new Error(`${path}.age: use filer.dateOfBirth and distribution date`);
  const payer = entry.get('payer');
  if (typeof payer !== 'string' || payer.trim() === '') throw new Error(`${path}.payer must be a nonempty string`);
  if (entry.has('iraBasis') || entry.get('iraSepSimple') === true) {
    throw new Error(`${path}: IRA distributions and Form 8606 basis are not supported`);
  }
  const code = String(entry.get('code'));
  if (entry.get('designatedRoth') === true || code === 'H' || code.includes('B')) {
    throw new Error(`${path}: designated Roth account distributions are not supported`);
  }
  for (const flag of ['iraSepSimple', 'designatedRoth']) {
    if (entry.has(flag) && typeof entry.get(flag) !== 'boolean') throw new Error(`${path}.${flag} must be a boolean`);
  }
  if (code !== 'G' && code !== '1' && code !== '7') throw new Error(`${path}.code must be G, 1, or 7`);
  const cents = (field: string) => Math.round(amount(entry.get(field, true), `${path}.${field}`) * 100);
  const gross = cents('gross');
  const date = calendarDate(entry.get('date'), `${path}.date`);
  const destinations = sequence(entry.get('destinations', true), `${path}.destinations`, (item, destinationPath) => {
    const destination = mapping(item, destinationPath, ['kind', 'account', 'amount', 'roth']);
    const kind = destination.get('kind');
    const account = destination.get('account');
    const roth = destination.has('roth');
    if (roth && (account !== 'plan' || kind !== 'direct' || destination.get('roth') !== true)) {
      throw new Error(`${destinationPath}.roth must be true and is only supported for a direct in-plan Roth rollover`);
    }
    const value = Math.round(amount(destination.get('amount', true), `${destinationPath}.amount`) * 100);
    if (account === 'cash') {
      if (destination.has('kind')) throw new Error(`${destinationPath}.kind is only allowed for rollovers`);
      return { group: 'cash' as const, account, value };
    }
    if (account !== 'traditionalIra' && account !== 'rothIra' && account !== 'plan') {
      throw new Error(`${destinationPath}.account must be traditionalIra, rothIra, plan, or cash`);
    }
    if (kind !== 'direct' && kind !== 'sixtyDay') {
      throw new Error(`${destinationPath}.kind must be direct or sixtyDay`);
    }
    const group = `${kind}${account === 'rothIra' || roth ? 'Roth' : 'Traditional'}` as const;
    return { group, account, value };
  });
  if (gross === 0 || destinations.length === 0) {
    throw new Error(`${path} requires a positive gross distribution and at least one destination`);
  }
  const totals = { directTraditional: 0, directRoth: 0, sixtyDayTraditional: 0, sixtyDayRoth: 0, cash: 0 };
  let directPlan = 0;
  let sixtyDayPlan = 0;
  for (const { group, account, value } of destinations) {
    totals[group] += value;
    if (account === 'plan' && group === 'directTraditional') directPlan += value;
    if (account === 'plan' && group === 'sixtyDayTraditional') sixtyDayPlan += value;
  }
  const rolledOver = rolloverDestinations.reduce((sum, group) => sum + totals[group], 0);
  if (rolledOver > gross || (destinations.some(({ group }) => group === 'cash') && rolledOver + totals.cash !== gross)) {
    throw new Error(`${path}.destinations must reconcile with the gross distribution`);
  }
  if (code === 'G' && totals.directTraditional + totals.directRoth === 0) {
    throw new Error(`${path}.code G requires a direct rollover destination`);
  }

  const basis = entry.has('afterTaxBasis') ? cents('afterTaxBasis') : undefined;
  const box2a = entry.has('taxableAmount') ? cents('taxableAmount') : undefined;
  if ((basis !== undefined && basis > gross) || (box2a !== undefined && box2a > gross)) {
    throw new Error(`${path}: box 2a and box 5 must each be at most gross`);
  }
  const soleRothConversion = destinations.length === 1 && totals.directRoth === gross;
  const pretax = entry.has('pretax') ? cents('pretax')
    : basis !== undefined ? gross - basis
    : soleRothConversion ? box2a : undefined;
  if (pretax === undefined) throw new Error(`${path}: pretax or afterTaxBasis is required`);
  if (pretax > gross || (basis !== undefined && pretax + basis !== gross)) {
    throw new Error(`${path}: pretax and afterTaxBasis must reconcile with gross`);
  }

  return {
    payer, date, code, gross: gross / 100, pretax: pretax / 100,
    ...(box2a !== undefined && { taxableAmount: box2a / 100 }),
    ...(entry.has('federalWithholding') && { federalWithholding: cents('federalWithholding') / 100 }),
    directPlan: directPlan / 100,
    sixtyDayPlan: sixtyDayPlan / 100,
    directTraditional: totals.directTraditional / 100,
    directRoth: totals.directRoth / 100,
    sixtyDayTraditional: totals.sixtyDayTraditional / 100,
    sixtyDayRoth: totals.sixtyDayRoth / 100,
  };
}

function parse1099Q(item: unknown, path: string): Form1099Q {
  const entry = mapping(item, path, ['payer', 'gross', 'earnings', 'basis', 'qualifiedExpenses', 'exception', 'rollover']);
  if (entry.has('qualifiedExpenses')) throw new Error(`${path}.qualifiedExpenses: use top-level qualifiedEducationExpenses`);
  const payer = entry.get('payer');
  if (typeof payer !== 'string' || payer.trim() === '') throw new Error(`${path}.payer must be a nonempty string`);
  for (const field of ['exception', 'rollover']) {
    if (entry.has(field) && entry.get(field) !== false) throw new Error(`${path}.${field}: 529 exceptions and rollovers are not supported`);
  }
  const gross = amount(entry.get('gross', true), `${path}.gross`);
  const earnings = amount(entry.get('earnings', true), `${path}.earnings`);
  const basis = amount(entry.get('basis', true), `${path}.basis`);
  if (Math.round(earnings * 100) + Math.round(basis * 100) !== Math.round(gross * 100)) {
    throw new Error(`${path}: gross must equal earnings plus basis`);
  }
  return { payer, gross, earnings, basis };
}

function calendarDate(value: unknown, path: string): string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new Error(`${path} must be a date in YYYY-MM-DD format`);
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new Error(`${path} must be a valid date`);
  }
  return value;
}

function charitableRecipient(entry: ReturnType<typeof mapping>, path: string): Pick<CharitableCash, 'organization' | 'type'> {
  const organization = entry.get('organization');
  if (typeof organization !== 'string' || organization.trim() === '') {
    throw new Error(`${path}.organization must be a nonempty string`);
  }
  const type = entry.get('type');
  if (type !== 'public' && type !== 'daf') throw new Error(`${path}.type must be public or daf`);
  return { organization, type };
}

function parseLot(node: unknown, path: string, taxYear: TaxYear, hasBroker: boolean): SaleLot {
  const lot = mapping(node, path, [
    'description', 'dateAcquired', 'dateSold', 'proceeds', 'reportedBasis', 'accruedMarketDiscount',
    'washSaleDisallowed', 'term', 'basisReportedToIrs', 'collectible', 'correctBasis', 'sellingExpenses',
  ]);
  const description = lot.get('description');
  if (typeof description !== 'string' || description.trim() === '') {
    throw new Error(`${path}.description must be a nonempty string`);
  }
  const term = lot.get('term');
  if (term !== 'short' && term !== 'long') {
    throw new Error(`${path}.term must be short or long, including for Form 1099-B with an undetermined term`);
  }
  const acquired = lot.get('dateAcquired');
  const dateAcquired = acquired === 'various' ? acquired : calendarDate(acquired, `${path}.dateAcquired`);
  const dateSold = calendarDate(lot.get('dateSold'), `${path}.dateSold`);
  if (!dateSold.startsWith(`${taxYear}-`)) throw new Error(`${path}.dateSold must be in TY${taxYear}`);
  if (dateAcquired !== 'various' && dateAcquired > dateSold) {
    throw new Error(`${path}.dateAcquired must be on or before the sale date`);
  }
  const basisReportedToIrs = lot.has('basisReportedToIrs') ? lot.get('basisReportedToIrs') : false;
  if (typeof basisReportedToIrs !== 'boolean' || (hasBroker && !lot.has('basisReportedToIrs'))) {
    throw new Error(`${path}.basisReportedToIrs must be a boolean`);
  }
  if (!hasBroker && basisReportedToIrs) throw new Error(`${path} has no broker to report basis to the IRS`);
  const collectible = lot.has('collectible') ? lot.get('collectible') : false;
  if (typeof collectible !== 'boolean') throw new Error(`${path}.collectible must be a boolean`);
  const proceeds = amount(lot.get('proceeds', true), `${path}.proceeds`);
  const basisNode = lot.get('reportedBasis', true);
  const reportedBasis = isScalar(basisNode) && basisNode.value === null
    ? null : amount(basisNode, `${path}.reportedBasis`);
  const correctBasis = lot.has('correctBasis') ? amount(lot.get('correctBasis', true), `${path}.correctBasis`) : undefined;
  if (reportedBasis === null && (basisReportedToIrs || correctBasis === undefined)) {
    throw new Error(`${path}: a null reportedBasis requires noncovered basis and a correctBasis`);
  }
  const accruedMarketDiscount = lot.has('accruedMarketDiscount')
    ? amount(lot.get('accruedMarketDiscount', true), `${path}.accruedMarketDiscount`) : 0;
  if (accruedMarketDiscount > 0) throw new Error(`${path}: Form 1099-B box 1f market discount is not supported`);
  const washSaleDisallowed = lot.has('washSaleDisallowed')
    ? amount(lot.get('washSaleDisallowed', true), `${path}.washSaleDisallowed`) : 0;
  const sellingExpenses = lot.has('sellingExpenses')
    ? amount(lot.get('sellingExpenses', true), `${path}.sellingExpenses`) : 0;
  const lossCents = Math.round((correctBasis ?? reportedBasis ?? 0) * 100) +
    Math.round(sellingExpenses * 100) - Math.round(proceeds * 100);
  if (washSaleDisallowed > 0 && Math.round(washSaleDisallowed * 100) > lossCents) {
    throw new Error(`${path}.washSaleDisallowed must not exceed the lot's loss after basis and expenses`);
  }
  return {
    description, dateAcquired, dateSold, term, basisReportedToIrs, collectible, proceeds,
    reportedBasis, correctBasis, accruedMarketDiscount, washSaleDisallowed, sellingExpenses,
  };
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
      if (name === 'isStudent' && value) throw new Error("Saver's Credit student rules not supported");
      if (value && collectionAnswers.includes(name)) {
        throw new Error(`answers.${name}: true is not supported yet`);
      }
      answers[name] = value;
    }
  }
  if (taxYear !== DEFAULT_TAX_YEAR) {
    if (answers.wasK12Educators === 'tpDid') {
      throw new Error(`answers.wasK12Educators: tpDid is not supported for ${taxYear} yet`);
    }
    if (answers.hadStudentLoanInterestPayments === true) {
      throw new Error(`answers.hadStudentLoanInterestPayments: true is not supported for ${taxYear} yet`);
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

function parseHsa(node: unknown): HsaInput {
  const unsupported = ['priorYearExcess', 'priorYearTestingPeriodIncome'] as const;
  const entry = mapping(node, 'hsa', [
    'coverage', 'monthsCovered', 'coveredOnDecember1', 'personalContributions', 'distributions', ...unsupported,
  ]);
  const coverage = entry.get('coverage');
  if (coverage !== 'selfOnly' && coverage !== 'family') {
    throw new Error('hsa.coverage must be selfOnly or family');
  }
  const monthsCovered = amount(entry.get('monthsCovered', true), 'hsa.monthsCovered');
  if (!Number.isInteger(monthsCovered) || monthsCovered < 1 || monthsCovered > 12) {
    throw new Error('hsa.monthsCovered must be an integer from 1 to 12');
  }
  let coveredOnDecember1: boolean | undefined;
  if (entry.has('coveredOnDecember1')) {
    const value = entry.get('coveredOnDecember1');
    if (typeof value !== 'boolean') throw new Error('hsa.coveredOnDecember1 must be a boolean');
    coveredOnDecember1 = value;
  } else if (monthsCovered < 12) {
    throw new Error('hsa.coveredOnDecember1 is required when hsa.monthsCovered is less than 12');
  }
  for (const field of unsupported) {
    if (!entry.has(field)) continue;
    const value = entry.get(field);
    if (typeof value !== 'boolean') throw new Error(`hsa.${field} must be a boolean`);
    if (value) throw new Error(`hsa.${field} not supported`);
  }

  const distributions = entry.has('distributions')
    ? sequence(entry.get('distributions', true), 'hsa.distributions', (item, path) => {
      const distribution = mapping(item, path, ['gross', 'qualifiedExpenses', 'code']);
      const gross = amount(distribution.get('gross', true), `${path}.gross`);
      const qualifiedExpenses = amount(distribution.get('qualifiedExpenses', true), `${path}.qualifiedExpenses`);
      if (qualifiedExpenses < gross) throw new Error('nonqualified HSA distributions not supported');
      const code = distribution.get('code');
      if (code !== 1 && code !== '1' && code !== 'normalDistribution') {
        throw new Error(`${path}.code: only normal HSA distributions (1099-SA code 1) are supported`);
      }
      return { gross, qualifiedExpenses };
    })
    : [];
  return {
    coverage, monthsCovered, coveredOnDecember1,
    personalContributions: optionalAmount(entry, 'personalContributions', 'hsa.personalContributions'),
    distributions,
  };
}

function parseCarryover(node: unknown, taxYear: TaxYear): CarryoverInput {
  const versionedFields = ['schemaVersion', 'fromTaxYear', 'capitalLoss', 'charitable', 'priorYear',
    'afterTax401kBasis', 'iraBasisAdded', 'notes'];
  const legacyFields = [...capitalLossFields, ...priorYearTaxFields];
  const versioned = isMap(node) && node.items.some(({ key }) => isScalar(key) &&
    typeof key.value === 'string' && versionedFields.includes(key.value));
  const carryoverIn = mapping(node, 'carryoverIn', versioned ? versionedFields : legacyFields);
  if (versioned) {
    if (!carryoverIn.has('schemaVersion')) throw new Error('carryoverIn.schemaVersion required (1)');
    if (amount(carryoverIn.get('schemaVersion', true), 'carryoverIn.schemaVersion') !== 1) {
      throw new Error('carryoverIn.schemaVersion must be 1');
    }
    const fromTaxYear = amount(carryoverIn.get('fromTaxYear', true), 'carryoverIn.fromTaxYear');
    if (fromTaxYear !== taxYear - 1) {
      throw new Error(`carryoverIn.fromTaxYear must be ${taxYear - 1} for taxYear ${taxYear}`);
    }
    const result: CarryoverInput = { shortTermCapitalLoss: 0, longTermCapitalLoss: 0 };
    if (carryoverIn.has('capitalLoss')) {
      const losses = mapping(carryoverIn.get('capitalLoss', true), 'carryoverIn.capitalLoss', ['shortTerm', 'longTerm']);
      result.shortTermCapitalLoss = optionalAmount(losses, 'shortTerm', 'carryoverIn.capitalLoss.shortTerm');
      result.longTermCapitalLoss = optionalAmount(losses, 'longTerm', 'carryoverIn.capitalLoss.longTerm');
    }
    if (carryoverIn.has('charitable')) {
      result.charitable = sequence(carryoverIn.get('charitable', true), 'carryoverIn.charitable', (item, path) => {
        const gift = mapping(item, path, ['category', 'contributionYear', 'amount']);
        const category = gift.get('category');
        if (category !== 'cash60' && category !== 'other50' && category !== 'capitalGain30') {
          throw new Error(`${path}.category must be cash60, other50, or capitalGain30`);
        }
        const contributionYear = amount(gift.get('contributionYear', true), `${path}.contributionYear`);
        if (!Number.isInteger(contributionYear) || contributionYear < 1 || contributionYear > fromTaxYear) {
          throw new Error(`${path}.contributionYear must be a positive integer no later than fromTaxYear`);
        }
        return { category, contributionYear, amount: amount(gift.get('amount', true), `${path}.amount`) };
      });
    }
    if (carryoverIn.has('priorYear')) {
      const path = 'carryoverIn.priorYear';
      const prior = mapping(carryoverIn.get('priorYear', true), path, [
        'tax', 'agi', 'returnStatus', 'citizenOrResidentAllPriorYear',
      ]);
      const status = prior.get('returnStatus');
      if (status !== 'filedFullYear' && status !== 'notFiledOrShortYear') {
        throw new Error(`${path}.returnStatus must be filedFullYear or notFiledOrShortYear`);
      }
      result.priorYearReturn = status;
      if (status === 'filedFullYear' && (!prior.has('tax') || !prior.has('agi'))) {
        throw new Error(missingForm2210Inputs);
      }
      if (prior.has('tax')) result.priorYearTax = amount(prior.get('tax', true), `${path}.tax`);
      if (prior.has('agi')) result.priorYearAgi = amount(prior.get('agi', true), `${path}.agi`, true);
      if (prior.has('citizenOrResidentAllPriorYear')) {
        const residency = prior.get('citizenOrResidentAllPriorYear');
        if (typeof residency !== 'boolean') throw new Error(`${path}.citizenOrResidentAllPriorYear must be a boolean`);
        result.citizenOrResidentAllPriorYear = residency;
      } else if (result.priorYearTax === 0) {
        throw new Error(`${path}.citizenOrResidentAllPriorYear is required when tax is zero`);
      }
    }
    for (const field of ['afterTax401kBasis', 'iraBasisAdded'] as const) {
      if (carryoverIn.has(field)) result[field] = amount(carryoverIn.get(field, true), `carryoverIn.${field}`);
    }
    if (carryoverIn.has('notes')) {
      result.notes = sequence(carryoverIn.get('notes', true), 'carryoverIn.notes', (item, path) => {
        if (!isScalar(item) || typeof item.value !== 'string') throw new Error(`${path} must be a string`);
        return item.value;
      });
    }
    return result;
  }
  const capitalLosses = Object.fromEntries(capitalLossFields.map((field) => [
    field, carryoverIn.has(field) ? amount(carryoverIn.get(field, true), `carryoverIn.${field}`) : 0,
  ])) as CapitalLosses;
  let priorYearTax: PriorYearTax | undefined;
  if (priorYearTaxFields.some((field) => carryoverIn.has(field))) {
    const priorYearReturn = carryoverIn.get('priorYearReturn');
    if (!carryoverIn.has('priorYearReturn')) throw new Error(missingPriorYearReturn);
    if (priorYearReturn !== 'filedFullYear' && priorYearReturn !== 'notFiledOrShortYear') {
      throw new Error('carryoverIn.priorYearReturn must be filedFullYear or notFiledOrShortYear');
    }
    priorYearTax = { priorYearReturn };
    if (priorYearReturn === 'filedFullYear' && (!carryoverIn.has('priorYearTax') || !carryoverIn.has('priorYearAgi'))) {
      throw new Error(missingForm2210Inputs);
    }
    if (carryoverIn.has('priorYearTax')) {
      priorYearTax.priorYearTax = amount(carryoverIn.get('priorYearTax', true), 'carryoverIn.priorYearTax');
    }
    if (carryoverIn.has('priorYearAgi')) {
      priorYearTax.priorYearAgi = amount(carryoverIn.get('priorYearAgi', true), 'carryoverIn.priorYearAgi', true);
    }
    if (carryoverIn.has('citizenOrResidentAllPriorYear')) {
      const residency = carryoverIn.get('citizenOrResidentAllPriorYear');
      if (typeof residency !== 'boolean') throw new Error('carryoverIn.citizenOrResidentAllPriorYear must be a boolean');
      priorYearTax.citizenOrResidentAllPriorYear = residency;
    } else if (priorYearTax.priorYearTax === 0) {
      throw new Error(missingPriorYearResidency);
    }
  }
  return { ...capitalLosses, ...priorYearTax };
}

export function parseReturn(yamlText: string): ReturnInput {
  const document = parseDocument(yamlText);
  const issue = document.errors[0] ?? document.warnings[0];
  if (issue) throw issue;

  const input = mapping(document.contents, '', [
    'taxYear', 'filingStatus', 'electToItemize', 'filer', 'w2s', 'form1099Ints', 'form1099Divs',
    'form1099Bs', 'otherSales', 'carryoverIn', 'afterTax401kBasisYearEnd', 'answers', ...scheduleATaxInputs,
    'stateEstimatedPayments', 'federalEstimatedPayments', 'returnFiledAndPaidDate', 'mortgages', 'charitableCash', 'charitableNoncash',
    'charitableCarryoverIn', 'hsa', 'retirementDistributions', 'form1099Qs', 'qualifiedEducationExpenses',
    ...schedule1AInputs, 'form8960Line9bOverride',
  ]);
  if (input.has('charitableCarryoverIn')) {
    throw new Error('Use carryoverIn.charitable instead of charitableCarryoverIn');
  }
  const yearNode = input.get('taxYear', true);
  const taxYear = requireSupportedTaxYear(isScalar(yearNode) ? yearNode.value : undefined);
  if (!isScalar(yearNode) || yearNode.source !== String(taxYear)) {
    throw new Error(`taxYear must be written as ${taxYear}`);
  }
  const filingStatus = input.get('filingStatus');
  if (filingStatus !== 'single') throw new Error('filingStatus must be single');
  const electToItemize = input.has('electToItemize') ? input.get('electToItemize') : false;
  if (typeof electToItemize !== 'boolean') throw new Error('electToItemize must be a boolean');

  const filer = mapping(input.get('filer', true), 'filer', ['dateOfBirth', 'tin']);
  const dateOfBirth = calendarDate(filer.get('dateOfBirth'), 'filer.dateOfBirth');
  const seniorBirthDateCutoff = schedule1ASeniorBirthDateCutoffs[taxYear];
  if (seniorBirthDateCutoff && dateOfBirth < seniorBirthDateCutoff) {
    throw new Error('Schedule 1-A (OBBBA senior deduction) not supported yet');
  }
  for (const field of schedule1AInputs) {
    if (optionalAmount(input, field, field) > 0) throw new Error(`${field}: Schedule 1-A not supported yet`);
  }
  const tin = filer.get('tin');
  const date = new Date(dateOfBirth);
  if (typeof tin !== 'string' || !/^\d{9}$/.test(tin)) {
    throw new Error('filer.tin must be a quoted string of nine digits');
  }
  const w2Entries = input.get('w2s', true);
  if (!isSeq(w2Entries) || w2Entries.items.length === 0) {
    throw new Error('w2s must be a nonempty sequence');
  }

  const w2s = w2Entries.items.map((entry, index): W2Input => {
    const path = `w2s[${index}]`;
    const w2 = mapping(entry, path, [
      'employer', 'wages', 'federalWithholding', 'socialSecurityWages', 'medicareWages', 'medicareWithheld',
      'stateWithholding', 'box12W',
    ]);
    const employer = w2.get('employer');
    if (typeof employer !== 'string' || employer.trim() === '') {
      throw new Error(`${path}.employer must be a nonempty string`);
    }
    const medicareWages = amount(w2.get('medicareWages', true), `${path}.medicareWages`);
    const medicareWithheld = medicareWages > 0 || w2.has('medicareWithheld')
      ? amount(w2.get('medicareWithheld', true), `${path}.medicareWithheld`)
      : 0;
    return {
      employer,
      wages: amount(w2.get('wages', true), `${path}.wages`),
      federalWithholding: amount(w2.get('federalWithholding', true), `${path}.federalWithholding`),
      socialSecurityWages: amount(w2.get('socialSecurityWages', true), `${path}.socialSecurityWages`),
      medicareWages,
      medicareWithheld,
      ...(w2.has('box12W') && { box12W: amount(w2.get('box12W', true), `${path}.box12W`) }),
      ...(w2.has('stateWithholding') && {
        stateWithholding: amount(w2.get('stateWithholding', true), `${path}.stateWithholding`),
      }),
    };
  });

  const hsa = input.has('hsa') ? parseHsa(input.get('hsa', true)) : undefined;
  const retirementDistributions = input.has('retirementDistributions')
    ? sequence(input.get('retirementDistributions', true), 'retirementDistributions', parseRetirementDistribution)
    : [];
  const form1099Qs = input.has('form1099Qs')
    ? sequence(input.get('form1099Qs', true), 'form1099Qs', parse1099Q)
    : [];
  const qualifiedEducationExpenses = form1099Qs.length || input.has('qualifiedEducationExpenses')
    ? amount(input.get('qualifiedEducationExpenses', true), 'qualifiedEducationExpenses')
    : undefined;
  if (!hsa && w2s.some((w2) => (w2.box12W ?? 0) > 0)) {
    throw new Error('hsa coverage is required when W-2 Box 12 code W contributions are reported');
  }

  const estimatedPayments = (field: 'stateEstimatedPayments' | 'federalEstimatedPayments') => input.has(field)
    ? sequence(input.get(field, true), field, (item, path) => {
      const entry = mapping(item, path, ['date', 'amount']);
      const date = calendarDate(entry.get('date'), `${path}.date`);
      if (field === 'federalEstimatedPayments' && date < `${taxYear}-01-01`) {
        throw new Error(`${path}.date must be on or after ${taxYear}-01-01`);
      }
      return {
        date,
        amount: amount(entry.get('amount', true), `${path}.amount`),
      };
    })
    : [];
  const stateEstimatedPayments = estimatedPayments('stateEstimatedPayments');
  const federalEstimatedPayments = estimatedPayments('federalEstimatedPayments');
  const mortgages = input.has('mortgages')
    ? sequence(input.get('mortgages', true), 'mortgages', (item, path) => {
      const entry = mapping(item, path, [
        'interest', 'points', 'outstandingPrincipal', 'originationDate', 'mortgageInsurancePremiums',
      ]);
      if (optionalAmount(entry, 'mortgageInsurancePremiums', `${path}.mortgageInsurancePremiums`) > 0) {
        throw new Error(`${path}.mortgageInsurancePremiums: Schedule A line 8d not supported`);
      }
      const originationDate = calendarDate(entry.get('originationDate'), `${path}.originationDate`);
      if (originationDate > `${taxYear}-12-31`) throw new Error(`${path}.originationDate is after the tax year`);
      return {
        originationDate,
        interest: optionalAmount(entry, 'interest', `${path}.interest`),
        points: optionalAmount(entry, 'points', `${path}.points`),
        outstandingPrincipal: amount(entry.get('outstandingPrincipal', true), `${path}.outstandingPrincipal`),
      };
    })
    : [];
  const charitableCash = input.has('charitableCash')
    ? sequence(input.get('charitableCash', true), 'charitableCash', (item, path): CharitableCash => {
      const entry = mapping(item, path, ['organization', 'amount', 'type']);
      return { ...charitableRecipient(entry, path), amount: amount(entry.get('amount', true), `${path}.amount`) };
    })
    : [];
  const charitableNoncash = input.has('charitableNoncash')
    ? sequence(input.get('charitableNoncash', true), 'charitableNoncash', (item, path): CharitableNoncash => {
      const entry = mapping(item, path, [
        'organization', 'type', 'description', 'dateAcquired', 'dateGiven', 'fairMarketValue', 'basis', 'publiclyTraded',
      ]);
      const recipient = charitableRecipient(entry, path);
      const description = entry.get('description');
      if (typeof description !== 'string' || description.trim() === '') {
        throw new Error(`${path}.description must be a nonempty string`);
      }
      const dateAcquired = calendarDate(entry.get('dateAcquired'), `${path}.dateAcquired`);
      const dateGiven = calendarDate(entry.get('dateGiven'), `${path}.dateGiven`);
      if (!dateGiven.startsWith(`${taxYear}-`)) throw new Error(`${path}.dateGiven must be in the tax year`);
      if (dateAcquired > dateGiven) throw new Error(`${path}.dateAcquired must be on or before dateGiven`);
      const publiclyTraded = entry.get('publiclyTraded');
      if (typeof publiclyTraded !== 'boolean') throw new Error(`${path}.publiclyTraded must be a boolean`);
      if (!publiclyTraded) {
        throw new Error(`${path}.publiclyTraded: only publicly traded securities supported (tangible or closely held property may be limited to basis; qualified appraisal needed)`);
      }
      return {
        ...recipient, description, dateAcquired, dateGiven, publiclyTraded,
        fairMarketValue: amount(entry.get('fairMarketValue', true), `${path}.fairMarketValue`),
        basis: amount(entry.get('basis', true), `${path}.basis`),
      };
    })
    : [];
  const form1099Bs = input.has('form1099Bs')
    ? sequence(input.get('form1099Bs', true), 'form1099Bs', (item, path) => {
      const entry = mapping(item, path, ['broker', 'lots']);
      const broker = entry.get('broker');
      if (typeof broker !== 'string' || broker.trim() === '') throw new Error(`${path}.broker must be a nonempty string`);
      const lots = sequence(entry.get('lots', true), `${path}.lots`, (lot, lotPath) => parseLot(lot, lotPath, taxYear, true));
      return { broker, lots };
    })
    : [];
  const otherSales = input.has('otherSales')
    ? sequence(input.get('otherSales', true), 'otherSales', (lot, path) => parseLot(lot, path, taxYear, false))
    : [];
  const carryoverIn = input.has('carryoverIn') ? parseCarryover(input.get('carryoverIn', true), taxYear) : undefined;

  const interestBoxes = Object.keys(interestBoxFacts) as InterestBoxes[];
  const form1099Ints = parseStatements(input.get('form1099Ints', true), 'form1099Ints', interestBoxes, [],
    (statement, path) => {
      if (statement.privateActivityBondInterest > statement.taxExemptInterest) {
        throw new Error(`${path} box 9 must not exceed box 8`);
      }
      return statement;
    });
  const dividendBoxes = (Object.keys(dividendBoxFacts) as (keyof typeof dividendBoxFacts)[])
    .filter((box) => box !== 'fatcaFilingRequired');
  const form1099Divs = parseStatements(
    input.get('form1099Divs', true), 'form1099Divs', dividendBoxes,
    ['fatcaFilingRequired', ...Object.keys(unsupportedDividendBoxes)],
    (statement, path, entry) => {
      const ordinaryCents = Math.round(statement.ordinaryDividends * 100);
      const qualifiedCents = Math.round(statement.qualifiedDividends * 100);
      const section199ACents = Math.round(statement.section199ADividends * 100);
      if (qualifiedCents > ordinaryCents) {
        throw new Error(`${path} box 1b must not exceed box 1a`);
      }
      if (section199ACents > ordinaryCents) {
        throw new Error(`${path} box 5 must not exceed box 1a`);
      }
      if (qualifiedCents + section199ACents > ordinaryCents) {
        throw new Error(`${path}: boxes 1b and 5 together must not exceed box 1a`);
      }
      if (Math.round(statement.unrecapturedSection1250Gain * 100) + Math.round(statement.collectiblesGain * 100) >
          Math.round(statement.capitalGainDistributions * 100)) {
        throw new Error(`${path}: boxes 2b and 2d together must not exceed box 2a`);
      }
      if (statement.privateActivityBondInterestDividends > statement.exemptInterestDividends) {
        throw new Error(`${path} box 13 must not exceed box 12`);
      }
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

  const answers = input.has('answers')
    ? parseAnswers(input.get('answers', true), taxYear, form1099Ints.length > 0)
    : undefined;
  const result: ReturnInput = {
    taxYear, filingStatus, filer: { dateOfBirth, tin }, w2s, form1099Ints, form1099Divs,
    form1099Bs, otherSales, carryoverIn, answers,
    stateEstimatedPayments, mortgages, charitableCash, charitableNoncash, retirementDistributions, form1099Qs,
    ...(qualifiedEducationExpenses !== undefined && { qualifiedEducationExpenses }),
    ...(input.has('federalEstimatedPayments') && { federalEstimatedPayments }),
    ...(input.has('electToItemize') && { electToItemize }),
    ...(hsa && { hsa }),
  };
  for (const field of scheduleATaxInputs) {
    if (input.has(field)) result[field] = amount(input.get(field, true), field);
  }
  if (input.has('afterTax401kBasisYearEnd')) {
    result.afterTax401kBasisYearEnd = amount(input.get('afterTax401kBasisYearEnd', true), 'afterTax401kBasisYearEnd');
  }
  if (input.has('returnFiledAndPaidDate')) {
    result.returnFiledAndPaidDate = calendarDate(input.get('returnFiledAndPaidDate'), 'returnFiledAndPaidDate');
  }
  if (input.has('form8960Line9bOverride')) {
    result.form8960Line9bOverride = amount(input.get('form8960Line9bOverride', true), 'form8960Line9bOverride');
  }
  const inputGraph = () => buildGraph(loadDictionary({ taxYear }), toPersister(result));
  let graph: ReturnType<typeof inputGraph> | undefined;
  if (mortgages.length) {
    graph = inputGraph();
    validateScheduleAScope(graph);
  }
  if (hsa || result.form8960Line9bOverride || retirementDistributions.length ||
      carryoverIn?.charitable?.some((entry) => isEligibleCharitableCarryover(entry, taxYear))) {
    graph ??= inputGraph();
    if (hsa) validateHsaScope(graph);
  }
  if (taxYear - date.getUTCFullYear() < 24) {
    const taxableInterest = form1099Ints.reduce((sum, form) =>
      sum + Math.round(form.interest * 100) + Math.round(form.treasuryInterest * 100), 0);
    const ordinaryDividends = form1099Divs.reduce((sum, form) => sum + Math.round(form.ordinaryDividends * 100), 0);
    const hasCapitalIncome = form1099Bs.some(({ lots }) => lots.length > 0) || otherSales.length > 0 ||
      form1099Divs.some(({ capitalGainDistributions }) => capitalGainDistributions > 0);
    if (hasCapitalIncome || taxableInterest + ordinaryDividends > 0 ||
        retirementDistributions.length > 0 || form1099Qs.length > 0) {
      graph ??= inputGraph();
      let unearnedIncomeCents = taxableInterest + ordinaryDividends;
      for (const path of ['/netCapitalGainOrLossBeforeRounding', '/retirementDistributionsTaxable', '/form1099QTaxableEarnings']) {
        const income = readFact(graph, path);
        if (!income.complete) throw new Error(`Incomplete income for Form 8615 check: ${path}`);
        unearnedIncomeCents += Math.max(0, Math.round(Number(income.value) * 100));
      }
      const threshold = readFact(graph, '/form8615UnearnedIncomeThreshold');
      if (!threshold.complete) throw new Error(`Missing Form 8615 unearned income threshold for ${taxYear}`);
      if (unearnedIncomeCents > Math.round(Number(threshold.value) * 100)) {
        throw new Error('Form 8615 (tax for certain children with unearned income) not supported');
      }
    }
  }

  return result;
}
