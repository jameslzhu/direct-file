import type { OtsForm, OtsResults } from './runOts.js';

interface Mapping {
  path: string;
  tolerance?: number;
  omittedZero?: true;
  blankEngineZero?: true;
  onlyWhenReported?: true;
  onlyWhenComplete?: true;
}

const defaultTolerance = 1;
const dollars = (path: string, options: Omit<Mapping, 'path'> = {}): Mapping => ({ path, ...options });
const optionalZero = (path: string) => dollars(path, { omittedZero: true });

// Labels are from OTS's text output. For example, 1040 line 12e is printed as L12.
export const lineMapping: Record<OtsForm, Record<string, Mapping>> = {
  US_1040: {
    L1a: dollars('/wages'),
    L2a: optionalZero('/taxExemptInterest'),
    L2b: dollars('/interestIncome'),
    L3a: dollars('/qualifiedDividends'),
    L3b: dollars('/ordinaryDividends'),
    L7a: dollars('/capitalGainsOrLosses'),
    L9: dollars('/totalIncome'),
    L10: dollars('/adjustmentsToIncome'),
    L11a: dollars('/agi'),
    L12: dollars('/standardOrItemizedDeductions'),
    L13a: dollars('/qualifiedBusinessIncomeDeduction'),
    L14: dollars('/totalDeductions'),
    L15: dollars('/taxableIncome'),
    L16: dollars('/tentativeTaxFromTaxableIncome'),
    L18: dollars('/totalTentativeTax'),
    L21: dollars('/nonRefundableCredits'),
    L22: dollars('/taxLessNonRefundableCredits'),
    L23: dollars('/schedule2Line21'),
    L24: dollars('/totalTax'),
    L25a: optionalZero('/formW2Withholding'),
    L25b: optionalZero('/form1099Withholding'),
    L25c: optionalZero('/otherFormWithholding'),
    L25d: optionalZero('/totalWithholding'),
    L26: dollars('/estimatedAndFromLastYear'),
    L32: dollars('/totalOtherPaymentsRefundableCredits'),
    L33: dollars('/totalPayments'),
    L34: optionalZero('/overpayment'),
    L37: optionalZero('/balanceDue'),
    S1_13: dollars('/hsaTotalDeductibleAmount', { omittedZero: true, blankEngineZero: true }),
    S2_2: optionalZero('/form6251Line11'),
    S2_11: optionalZero('/form8959Line7'),
    S2_12: optionalZero('/form8960Line17'),
    S3_1: dollars('/sched3Line1'),
    A5a: dollars('/scheduleALine5a'),
    A5b: dollars('/scheduleALine5b'),
    A5c: dollars('/scheduleALine5c'),
    A5d: dollars('/scheduleALine5d'),
    A5e: dollars('/scheduleALine5e'),
    A8a: optionalZero('/scheduleALine8a'),
    A11: optionalZero('/scheduleALine11'),
    A12: optionalZero('/scheduleALine12'),
    A13: optionalZero('/scheduleALine14'),
    A14: optionalZero('/scheduleALine15'),
    A17: optionalZero('/scheduleAItemizedWorksheetLine1'),
    D1bh: dollars('/scheduleDLine1b', { onlyWhenReported: true }),
    D2h: dollars('/scheduleDLine2', { onlyWhenReported: true }),
    D3h: dollars('/scheduleDLine3', { onlyWhenReported: true }),
    D7: dollars('/scheduleDLine7', { onlyWhenReported: true }),
    D8bh: dollars('/scheduleDLine8b', { onlyWhenReported: true }),
    D9h: dollars('/scheduleDLine9', { onlyWhenReported: true }),
    D10h: dollars('/scheduleDLine10', { onlyWhenReported: true }),
    D15: dollars('/scheduleDLine15', { onlyWhenReported: true }),
    D16: dollars('/scheduleDLine16', { onlyWhenReported: true }),
    D18: dollars('/scheduleDLine18', { onlyWhenReported: true }),
    D19: dollars('/scheduleDLine19', { onlyWhenReported: true }),
    D21: dollars('/scheduleDLine21', { onlyWhenReported: true }),
  },
  Form_8959: {
    L1: dollars('/form8959Line1'),
    L4: dollars('/form8959Line4'),
    L5: dollars('/form8959Line5'),
    L6: dollars('/form8959Line6'),
    L7: dollars('/form8959Line7'),
    L18: dollars('/form8959Line7'),
    L19: dollars('/form8959Line19'),
    L20: dollars('/form8959Line20'),
    L21: dollars('/form8959Line21'),
    L22: dollars('/form8959Line22'),
    L24: dollars('/form8959Line24'),
  },
  Form_8960: {
    L1: dollars('/form8960Line1'),
    L2: dollars('/form8960Line2'),
    L5a: dollars('/form8960Line5a'),
    L5d: dollars('/form8960Line5d'),
    L8: dollars('/form8960Line8'),
    L9b: dollars('/form8960Line9b'),
    L11: dollars('/form8960Line11'),
    L12: dollars('/form8960Line12'),
    L13: dollars('/form8960Line13'),
    L14: dollars('/form8960Line14'),
    L15: dollars('/form8960Line15'),
    L16: dollars('/form8960Line16'),
    L17: dollars('/form8960Line17'),
  },
  Form_8995: {
    L6: optionalZero('/form8995Line6'),
    L7: optionalZero('/form8995Line7'),
    L8: dollars('/form8995Line8'),
    L9: dollars('/form8995Line9'),
    L10: dollars('/form8995Line10'),
    L11: dollars('/form8995Line11'),
    L12: optionalZero('/form8995Line12'),
    L13: dollars('/form8995Line13'),
    L14: dollars('/form8995Line14'),
    L15: dollars('/form8995Line15'),
  },
  HSA_Form_8889: {
    L2: dollars('/primaryFiler/hsaNonemployerContributionsTotal'),
    L8: dollars('/primaryFiler/hsaTotalContributionLimit'),
    L9: dollars('/primaryFiler/hsaContributionsW2sTotal'),
    L11: dollars('/primaryFiler/hsaEmployerContributionsAndFundingDistributionTotal'),
    L12: dollars('/primaryFiler/hsaContributionLimitLessLine11'),
    L13: dollars('/primaryFiler/hsaTotalDeductibleAmount'),
    // The engine leaves Part II line 16 blank when there are no distributions.
    L16: dollars('/primaryFiler/hsaCalculatedTaxableHsaDistributionTotal', { blankEngineZero: true }),
  },
  Form_2210: {
    L1: dollars('/form2210Line1'),
    L2: dollars('/form2210Line2'),
    L4: dollars('/form2210Line4'),
    L5: dollars('/form2210Line5', { tolerance: 0.01 }),
    L6: dollars('/form2210Line6'),
    L7: dollars('/form2210Line7'),
    L8: dollars('/form2210Line8', { onlyWhenComplete: true }),
    L9: dollars('/form2210Line9', { onlyWhenComplete: true }),
    ...Object.fromEntries(['a', 'b', 'c', 'd'].flatMap((column, index) =>
      // Column (a) copies line 11 directly to line 15. Lines 12–14 are shaded.
      (column === 'a' ? [10, 11, 15, 16, 17, 18] : [10, 11, 12, 13, 14, 15, 16, 17, 18]).map((line) => [
        `SecA_${line}${column}`, dollars(`/form2210Q${index + 1}Line${line}`, { onlyWhenComplete: true }),
      ]))),
  },
};

export function compareOts(results: OtsResults, read: (path: string) => number | undefined) {
  const mapped = [];
  const unmapped = [];
  for (const [form, lines] of Object.entries(results) as [OtsForm, NonNullable<OtsResults[OtsForm]>][]) {
    const mappings = lineMapping[form];
    const compared = new Set<string>();
    for (const [line, mapping] of Object.entries(mappings)) {
      const { path, tolerance = defaultTolerance, omittedZero, blankEngineZero, onlyWhenReported, onlyWhenComplete } = mapping;
      const reported = lines.get(line);
      if (onlyWhenReported && !reported) continue;
      const values = reported ?? (omittedZero ? [0] : []);
      const engine = read(path) ?? (blankEngineZero ? 0 : undefined);
      if (onlyWhenComplete && engine === undefined) continue;
      const matches = engine !== undefined && values.length > 0 && values.every((ots) =>
        Math.abs(Math.round(ots * 100) - Math.round(engine * 100)) <= Math.round(tolerance * 100));
      mapped.push({ form, line, path, values, engine, tolerance, matches });
      compared.add(line);
    }
    for (const [line, values] of lines) {
      if (!compared.has(line)) unmapped.push({ form, line, values });
    }
  }
  return { mapped, unmapped };
}

export const oracleLimits = [
  'OTS receives Schedule D special-rate gains, AMT line 2g, the foreign tax credit, and Form 8960 line 9b from the engine. The solvers cross-check the downstream calculations.',
  'The 1040 solver computes AMT internally and receives Additional Medicare Tax and NIIT from the standalone OTS solvers.',
  'The Form 8889 contribution limit and Form 2210 safe harbor and installment inputs are prepared by the harness.',
  'Form 2210 checks required payments and underpayments. The penalty dollar amount comes from a separate worksheet.',
  'California returns are outside this comparison.',
];
