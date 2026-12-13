import type { ReturnInput, SaleLot } from '../src/input/schema.js';
import { otsValue } from './parseOts.js';
import type { OtsLines } from './parseOts.js';

type Fields = Record<string, number | string>;
type ReadAmount = (path: string) => number;

function form(title: string, labels: string, fields: Fields): string {
  const rows = labels.trim().split(/\s+/).map((token) => {
    // Text entries end at the newline. Numeric entries can span lines and end at a semicolon.
    const text = token.startsWith('@');
    const label = text ? token.slice(1) : token;
    const field = fields[label] ?? '';
    const value = typeof field === 'number' && !Number.isInteger(field) ? field.toFixed(2) : field;
    // The 1040's Schedule B pass expects these terminators on their own lines.
    if (label === 'L2b' || label === 'L3b') return `${label}\n${value}\n;`;
    return text ? `${label} ${value}` : `${label} ${value} ;`;
  });
  return [`Title: ${title}`, ...rows, ''].join('\n');
}

const identity = '@YourName: @YourSocSec#:';
const pdf = '@Round_PDF_to_Whole_Dollars';
const yesNo = (value?: boolean) => value ? 'Y' : 'N';
const sum = <T>(items: readonly T[] | undefined, amount: (item: T) => number) =>
  (items ?? []).reduce((total, item) => total + amount(item), 0);

const federalLabels = `
  @Status @You_65+Over? @You_Blind? @Spouse_65+Over? @Spouse_Blind?
  @Dependents @CkHomeInUS @VirtCurr? @CkSepLivedApart
  L1a L1b L1c L1d L1e L1f L1g L1h @L1h_type: L1i
  L2a L2b L3a @CkL3c1 L3b @CkL3c2 L4a L4b @Rollover @QCD L5a L5b @Rollover @PSO L6a
  L13a L19 L25a L25b L25c L26 L27 L28 L29 L30 ApplyTo2025 L38
  @f8949_spreadsheet-A/D: CapGains-A/D @f8949_spreadsheet-B/E: CapGains-B/E
  @f8949_spreadsheet-C/F: CapGains-C/F @f8949_spreadsheet-G/J: CapGains-G/J
  @f8949_spreadsheet-H/K: CapGains-H/K @f8949_spreadsheet-I/L: CapGains-I/L
  D1ad D1ae D4 D5 D6 D8ad D8ae D11 D12 D13 D14 D19 Collectibles
  S1_1099K_err S1_1 S1_2a @S1_2b: S1_3 S1_4 S1_5 S1_6 S1_7
  S1_8a S1_8b S1_8c S1_8d S1_8e S1_8f S1_8g S1_8h S1_8i S1_8j S1_8k S1_8l
  S1_8m S1_8n S1_8o S1_8p S1_8q S1_8r S1_8s S1_8t S1_8u S1_8v S1_8z @S1_8z_Type:
  S1_11 S1_12 S1_13 S1_14 S1_15 S1_16 S1_17 S1_18 S1_19a @AlimRecipSSN: @DivorceDate:
  S1_20 S1_21 S1_23 S1_24a S1_24b S1_24c S1_24d S1_24e S1_24f S1_24g S1_24h
  S1_24i S1_24j S1_24k S1_24z @S1_24z_Type:
  S1A_2a S1A_2b S1A_2c S1A_2d S1A_4a S1A_4b S1A_5 S1A_14a S1A_14b
  @S1A_22a S1A_22aii S1A_22aiii @S1A_22b S1A_22bii S1A_22biii
  A1 A5a CheckBoxA5a A5b A5c A6 A8a A8b A8c A9 A11 A12 A13 A15 A16 A18
  B7a B7aa B7b B8 AMTws2c AMTws2g AMTws3 AMTws8
  S2_1a S2_1b S2_1c S2_1d S2_1e S2_1f S2_1y S2_4 S2_5 S2_6 S2_8 S2_9
  S2_11 S2_12 S2_13 S2_14 S2_15 S2_16 S2_17a @S2_17a_Type:
  S2_17b S2_17c S2_17d S2_17e S2_17f S2_17g S2_17h S2_17i S2_17j S2_17k
  S2_17l S2_17m S2_17n S2_17o S2_17p S2_17q S2_17z @S2_17z_Type: S2_19 S2_20
  S3_1 S3_2 S3_3 S3_4 S3_5a S3_5b S3_6a S3_6b S3_6c S3_6d S3_6e S3_6f S3_6g
  S3_6h S3_6i S3_6j S3_6k S3_6l S3_6m S3_6z @S3_6z_Type:
  S3_9 S3_10 S3_11 S3_12 S3_13a S3_13b S3_13c S3_13d S3_13z @S3_13z_Type:
  @Your1stName: @YourLastName: @YourSocSec#:
  @Spouse1stName: @SpouseLastName: @SpouseSocSec#:
  @Number&Street: @Apt#: @Town/City: @State: @ZipCode: @YourOccupat: @SpouseOccupat:
`;

function saleRow(lot: SaleLot): string {
  const basis = lot.reportedBasis ?? lot.correctBasis ?? 0;
  const correction = basis - (lot.correctBasis ?? basis);
  const codes = [correction ? 'B' : '', lot.collectible ? 'C' : '',
    lot.sellingExpenses ? 'E' : '', lot.washSaleDisallowed ? 'W' : ''].join('');
  const adjustment = correction - lot.sellingExpenses + lot.washSaleDisallowed;
  // OTS derives holding period from dates unless a various-* token supplies it.
  const bought = `various-${lot.term}`;
  const [year, month, day] = lot.dateSold.split('-');
  const sold = `${month}-${day}-${year}`;
  return `\n${basis} ${bought} ${lot.proceeds} ${sold} ${codes || '~'} ${adjustment}`;
}

export interface FederalTransfers {
  hsaDeduction?: number;
  medicareTax?: number;
  medicareWithholding?: number;
  niit?: number;
  qbiDeduction?: number;
}

export function toOts1040(input: ReturnInput, read: ReadAmount, transfers: FederalTransfers = {}): string {
  if (input.taxYear !== 2025 || input.filingStatus !== 'single') {
    throw new Error('OTS comparison requires a TY2025 single-filer scenario');
  }
  if (input.answers?.canBeClaimed || input.retirementDistributions?.length || input.form1099Qs?.length) {
    throw new Error('OTS comparison does not support dependent filers, retirement distributions, or Form 1099-Q');
  }
  const { w2s, form1099Ints: ints, form1099Divs: divs, carryoverIn } = input;
  const covered: string[] = [];
  const noncovered: string[] = [];
  for (const broker of input.form1099Bs ?? []) {
    for (const lot of broker.lots) (lot.basisReportedToIrs ? covered : noncovered).push(saleRow(lot));
  }

  return form('US Federal 1040 Tax Form - 2025', federalLabels, {
    Status: 'Single', 'You_65+Over?': yesNo(input.filer.dateOfBirth <= '1961-01-01'),
    'You_Blind?': yesNo(input.answers?.isBlind), 'Spouse_65+Over?': 'N', 'Spouse_Blind?': 'N',
    Dependents: 0, CkHomeInUS: 'Y', 'VirtCurr?': 'N', CkSepLivedApart: 'N',
    CkL3c1: 'N', CkL3c2: 'N', Rollover: 'N', QCD: 'N', PSO: 'N',
    L1a: sum(w2s, (w2) => w2.wages),
    L2a: sum(ints, (box) => box.taxExemptInterest) + sum(divs, (box) => box.exemptInterestDividends),
    L2b: sum(ints, (box) => box.interest + box.treasuryInterest),
    L3a: sum(divs, (box) => box.qualifiedDividends),
    L3b: sum(divs, (box) => box.ordinaryDividends),
    L13a: transfers.qbiDeduction ?? 0,
    L25a: sum(w2s, (w2) => w2.federalWithholding),
    L25b: sum(ints, (box) => box.federalWithholding) + sum(divs, (box) => box.federalWithholding),
    L25c: transfers.medicareWithholding ?? 0,
    L26: sum(input.federalEstimatedPayments, (payment) => payment.amount),
    'CapGains-A/D': covered.join(''),
    'CapGains-B/E': noncovered.join(''),
    'CapGains-C/F': (input.otherSales ?? []).map(saleRow).join(''),
    D6: -(carryoverIn?.shortTermCapitalLoss ?? 0),
    D13: sum(divs, (box) => box.capitalGainDistributions),
    D14: -(carryoverIn?.longTermCapitalLoss ?? 0),
    D19: read('/scheduleDLine19'),
    // OTS applies short- and long-term losses to this pre-net amount.
    Collectibles: read('/rateGain28Line1') + read('/rateGain28Line4'),
    S1_13: transfers.hsaDeduction ?? 0,
    A5a: sum(w2s, (w2) => w2.stateWithholding ?? 0) +
      sum(input.stateEstimatedPayments, (payment) => payment.date.startsWith('2025-') ? payment.amount : 0) +
      (input.priorYearStateBalancePaid ?? 0),
    CheckBoxA5a: 'N',
    A5b: input.realEstateTaxes ?? 0,
    A5c: input.personalPropertyTaxes ?? 0,
    A8a: sum(input.mortgages, (mortgage) => mortgage.interest + mortgage.points),
    A11: sum(input.charitableCash, (gift) => gift.amount),
    A12: sum(input.charitableNoncash, (gift) => Math.min(gift.fairMarketValue,
      gift.dateGiven > `${Number(gift.dateAcquired.slice(0, 4)) + 1}${gift.dateAcquired.slice(4)}`
        ? gift.fairMarketValue : gift.basis)),
    A13: sum(carryoverIn?.charitable, (gift) => gift.amount),
    A18: yesNo(input.electToItemize),
    B7a: yesNo(input.answers?.hasForeignAccounts),
    B7aa: 'N',
    B8: yesNo(input.answers?.isForeignTrustsGrantor || input.answers?.hasForeignTrustsTransactions),
    AMTws2g: read('/form6251Line2g'),
    S2_11: transfers.medicareTax ?? 0,
    S2_12: transfers.niit ?? 0,
    S3_1: read('/sched3Line1'),
    'Your1stName:': 'Synthetic',
    'YourLastName:': 'Filer',
  });
}

export function toOts8959(input: ReturnInput): string {
  return form('2025 Form 8959 Additional Medicare Tax', `${identity} @Status L1 L2 L3 L8 L14 L19 L23 ${pdf}`, {
    Status: 'Single',
    L1: sum(input.w2s, (w2) => w2.medicareWages),
    L19: sum(input.w2s, (w2) => w2.medicareWithheld),
    Round_PDF_to_Whole_Dollars: 'N',
  });
}

export function toOts8960(federal: OtsLines, read: ReadAmount): string {
  return form('2025 Form 8960 Net Investment Income Tax', `
    ${identity} @Status @Entity @Sec6013g @Sec6013h @Sec1141_10g
    L1 L2 L3 L4a L4b L5a L5b L5c L6 L7 L9a L9b L9c L10 L13 L18b L19a L19b ${pdf}
  `, {
    Status: 'Single', Entity: 'Individual', Sec6013g: 'N', Sec6013h: 'N', Sec1141_10g: 'N',
    L1: otsValue(federal, 'L2b'),
    L2: otsValue(federal, 'L3b'),
    L5a: otsValue(federal, 'L7a'),
    L9b: read('/form8960Line9b'),
    L13: otsValue(federal, 'L11a'),
    Round_PDF_to_Whole_Dollars: 'N',
  });
}

export function toOts8995(input: ReturnInput, federal: OtsLines, federalFilename: string): string {
  const businesses = ['i', 'ii', 'iii', 'iv', 'v'].map((row) => `@L1_${row}_a: @L1_${row}_b: L1_${row}_c`);
  const netGain = Math.max(0, Math.min(otsValue(federal, 'D15', 0), otsValue(federal, 'L7a')));
  const distributionOnly = !federal.has('D15') ? Math.max(0, otsValue(federal, 'L7a')) : netGain;
  return form('2025 Form 8995 Qualified Business Income Deduction Simplified Computation', `
    @FileName1040 @FileNameSchC ${businesses.join(' ')} L3 L6 L7 L12 ${pdf}
  `, {
    FileName1040: federalFilename,
    L6: sum(input.form1099Divs, (box) => box.section199ADividends),
    L12: distributionOnly + otsValue(federal, 'L3a'),
    Round_PDF_to_Whole_Dollars: 'N',
  });
}

export function toOts8889(input: ReturnInput): string | undefined {
  const hsa = input.hsa;
  if (!hsa) return;
  const family = hsa.coverage === 'family';
  const months = hsa.coveredOnDecember1 ? 12 : hsa.monthsCovered;
  return form('8889 HSA Form - 2025', `
    ${identity} @L1: L2 L3 L4 L6 L7 L9 L10 L14a L14b L15 @L17a: L18 L19
  `, {
    'L1:': family ? 'Family' : 'Self-Only',
    L2: hsa.personalContributions,
    L3: (family ? 8550 : 4300) * months / 12,
    L7: input.filer.dateOfBirth <= '1970-12-31' ? 1000 * months / 12 : 0,
    L9: sum(input.w2s, (w2) => w2.box12W ?? 0),
    L14a: sum(hsa.distributions, (distribution) => distribution.gross),
    L15: sum(hsa.distributions, (distribution) => distribution.qualifiedExpenses),
    'L17a:': 'N',
  });
}

export function toOts2210(input: ReturnInput, federal: OtsLines): string | undefined {
  const priorYear = input.carryoverIn;
  if (!priorYear?.priorYearReturn) return;
  const withholding = otsValue(federal, 'L25d', 0);
  const dates = ['2025-04-15', '2025-06-16', '2025-09-15', '2026-01-15'];
  const columns = ['a', 'b', 'c', 'd'];
  const sectionA: Fields = {};
  columns.forEach((column, index) => {
    sectionA[`SecA_11${column}`] = withholding / 4 + sum(input.federalEstimatedPayments, ({ date, amount }) =>
      date <= dates[index] && (index === 0 || date > dates[index - 1]) ? amount : 0);
  });
  const currentYear = (otsValue(federal, 'L22') + otsValue(federal, 'L23') - otsValue(federal, 'L32')) * 0.9;
  const priorPayment = priorYear.priorYearReturn === 'filedFullYear'
    ? (priorYear.priorYearTax ?? 0) * ((priorYear.priorYearAgi ?? 0) > 150000 ? 1.1 : 1)
    : 0;
  // With no eligible prior-year payment, OTS still takes min(L5, L8).
  const zeroTaxException = priorYear.priorYearReturn === 'filedFullYear' &&
    priorYear.priorYearTax === 0 && priorYear.citizenOrResidentAllPriorYear;
  const annualized = [1, 4, 7, 9, 12, 14, 16, 18, 28, 30, 32].flatMap((line) =>
    (line === 7 || line === 12 ? ['a'] : columns).map((col) => `SchdAI_${line}${col}`));
  return form('Form 2210 for Tax Year 2025', `
    ${identity} @Entity @Status L1 L2 L3 L6 L8 @BoxA @BoxB @BoxC @BoxD @BoxE
    SecA_11a SecA_11b SecA_11c SecA_11d ${annualized.join(' ')} L19 ${pdf}
  `, {
    Entity: 'Individual', Status: 'Single',
    L1: otsValue(federal, 'L22'),
    L2: otsValue(federal, 'L23'),
    L3: otsValue(federal, 'L32'),
    L6: withholding,
    L8: priorPayment || (zeroTaxException ? 0 : currentYear),
    BoxA: 'N', BoxB: 'N', BoxC: 'N', BoxD: 'N', BoxE: 'N',
    ...sectionA,
    Round_PDF_to_Whole_Dollars: 'N',
  });
}
