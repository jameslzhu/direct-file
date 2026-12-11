import { describe, expect, it } from 'vitest';
import { loadDictionary } from '../src/dictionary.js';
import { buildGraph, readFact } from '../src/graph.js';
import { parseReturn } from '../src/input/schema.js';
import { toPersister } from '../src/input/toPersister.js';

function returnWithWages(wages: number, taxYear = 2026) {
  return `taxYear: ${taxYear}
filingStatus: single
filer: { dateOfBirth: 1990-01-01, tin: '123456789' }
w2s:
  - employer: Example Employer
    wages: ${wages}
    federalWithholding: 0
    socialSecurityWages: ${Math.min(wages, 184500)}
    medicareWages: ${wages}
    medicareWithheld: ${(wages * 0.0145).toFixed(2)}
`;
}

function expectFacts(yaml: string, expected: Record<string, number | boolean>) {
  const input = parseReturn(yaml);
  const graph = buildGraph(loadDictionary({ taxYear: input.taxYear }), toPersister(input));
  for (const [name, value] of Object.entries(expected)) {
    expect(readFact(graph, `/${name}`), name).toEqual({
      complete: true,
      value: typeof value === 'number' ? value.toFixed(2) : String(value),
    });
  }
}

function mortgage(interest: number, principal = 600_000, date = '2020-06-01') {
  return `mortgages:
  - { interest: ${interest}, outstandingPrincipal: ${principal}, originationDate: ${date} }
`;
}

function gift(amount: number, type = 'public') {
  return `charitableCash:
  - { organization: Example Charity, amount: ${amount}, type: ${type} }
`;
}

describe('Schedule A', () => {
  it.each([
    [300_000, 40_400],
    [600_000, 11_900],
    [700_000, 10_000],
    [505_000, 40_400],
  ])('applies the SALT cap at AGI %s', (wages, cap) => {
    expectFacts(returnWithWages(wages) + 'realEstateTaxes: 50000\n', {
      scheduleALine5e: cap,
    });
  });

  it('rounds the SALT worksheet line 7 half-dollar up before applying the cap', () => {
    expectFacts(returnWithWages(505_005) + 'realEstateTaxes: 50000\n', {
      scheduleASaltCapReduction: 2, scheduleALine5e: 40_398,
    });
  });

  it('uses only estimated payments dated within the year and sums line 5a with cents', () => {
    const yaml = returnWithWages(60_000) + `    stateWithholding: 100.25
  - employer: Example Second Employer
    wages: 0
    federalWithholding: 0
    socialSecurityWages: 0
    medicareWages: 0
    stateWithholding: 200.25
stateEstimatedPayments:
  - { date: 2025-12-31, amount: 10000 }
  - { date: 2026-01-01, amount: 300.25 }
  - { date: 2026-12-31, amount: 400.25 }
  - { date: 2027-01-01, amount: 10000 }
priorYearStateBalancePaid: 500.25
realEstateTaxes: 5000.50
personalPropertyTaxes: 100.49
`;
    expectFacts(yaml, {
      scheduleALine5a: 1501, scheduleALine5b: 5001, scheduleALine5c: 100, scheduleALine5e: 6602,
    });
  });

  it('I1 itemizes SALT, mortgage interest, and cash gifts after the floor', () => {
    const yaml = returnWithWages(300_000) + 'realEstateTaxes: 50000\n' + mortgage(20_000) + gift(5000);
    expectFacts(yaml, {
      agi: 300_000, scheduleALine5e: 40_400, scheduleALine8a: 20_000, scheduleALine15: 3500,
      scheduleALine18: 63_900, standardOrItemizedDeductions: 63_900, wantsStandardDeduction: false,
      nonItemizerCharitableDeduction: 0, taxableIncome: 236_100, tentativeTaxFromTaxableIncome: 52_008,
      form8959Line7: 900, totalTax: 52_908,
    });
  });

  it('includes a donor-advised fund gift on Schedule A line 11 when itemizing', () => {
    const yaml = returnWithWages(300_000) + 'realEstateTaxes: 50000\n' + mortgage(20_000) + gift(5000) +
      '  - { organization: Example Donor-Advised Fund, amount: 3000, type: daf }\n';
    expectFacts(yaml, { scheduleALine11: 8000, wantsStandardDeduction: false });
  });

  it('I2 limits itemized deductions in the 37% bracket', () => {
    const yaml = returnWithWages(800_000) + 'realEstateTaxes: 50000\n' + mortgage(30_000) + gift(20_000);
    expectFacts(yaml, {
      scheduleALine5e: 10_000, scheduleALine15: 16_000, scheduleAItemizedWorksheetLine1: 56_000,
      scheduleAItemizedWorksheetLine6: 159_400, scheduleAItemizedWorksheetLine7: 56_000,
      scheduleAItemizedWorksheetLine8: 3024, scheduleALine18: 52_976, taxableIncome: 747_024,
      tentativeTaxFromTaxableIncome: 232_356, form8959Line7: 5400, totalTax: 237_756,
    });
  });

  it.each([
    ['public', 1000, 42_900, 4903],
    ['daf', 0, 43_900, 5023],
  ])('N1/N2 applies line 12f according to eligibility for a %s gift', (type, deduction, income, tax) => {
    expectFacts(returnWithWages(60_000) + 'realEstateTaxes: 3000\n' + gift(1500, type), {
      scheduleALine18: 4200, standardOrItemizedDeductions: 16_100, wantsStandardDeduction: true,
      nonItemizerCharitableDeduction: deduction, taxableIncome: income, totalTax: tax,
    });
  });

  it('counts line 12f when deciding whether to itemize', () => {
    // Itemized 15,000 + (1,800 - 500 floor) = 16,300 beats 16,100 alone, but
    // standard + line 12f = 17,100 is larger (2026 draft Schedule A, line 19 tip).
    // Taxable 82,900, table midpoint 82,925: 5,800 + 22% x 32,525 = 12,955.50 -> 12,956.
    expectFacts(returnWithWages(100_000) + 'realEstateTaxes: 15000\n' + gift(1800, 'public'), {
      scheduleALine18: 16_300, wantsStandardDeduction: true, standardOrItemizedDeductions: 16_100,
      nonItemizerCharitableDeduction: 1_000, taxableIncome: 82_900, totalTax: 12_956,
    });
  });

  it('chooses the standard deduction on a tie', () => {
    expectFacts(returnWithWages(60_000) + mortgage(16_100), {
      scheduleALine18: 16_100, standardOrItemizedDeductions: 16_100, wantsStandardDeduction: true,
    });
  });

  it('enforces the aggregate acquisition debt limits and accepts pre-cutoff loans', () => {
    const yaml = returnWithWages(300_000);
    expect(() => parseReturn(yaml + mortgage(20_000, 800_000))).toThrow('Publication 936 worksheet');
    expect(() => parseReturn(yaml + mortgage(20_000, 800_000, '2017-12-16'))).toThrow('not supported');
    expect(() => parseReturn(yaml + mortgage(20_000, 510_000) +
      '  - { interest: 1200, outstandingPrincipal: 250000, originationDate: 2024-01-15 }\n'))
      .toThrow('Publication 936 worksheet');
    expectFacts(yaml + mortgage(20_000, 900_000, '2016-06-01') +
      '  - { interest: 0.25, points: 0.25, outstandingPrincipal: 0, originationDate: 2016-01-01 }\n', {
      scheduleALine8a: 20_001,
    });
  });

  it('accepts acquisition debt at each cap and rejects a cent over the older debt cap', () => {
    const yaml = returnWithWages(300_000);
    expectFacts(yaml + mortgage(20_000, 750_000), { scheduleALine8a: 20_000 });
    expectFacts(yaml + mortgage(20_000, 1_000_000, '2017-12-15'), { scheduleALine8a: 20_000 });
    expect(() => parseReturn(yaml + mortgage(20_000, 1_000_000.01, '2017-12-15')))
      .toThrow('Publication 936 worksheet');
  });

  it('accepts a zero Form 1098 box 5 amount and rejects a positive amount', () => {
    const yaml = returnWithWages(300_000) + `mortgages:
  - interest: 20000
    outstandingPrincipal: 600000
    originationDate: 2020-06-01
`;
    expectFacts(yaml + '    mortgageInsurancePremiums: 0\n', { scheduleALine8a: 20_000 });
    expect(() => parseReturn(yaml + '    mortgageInsurancePremiums: 0.01\n'))
      .toThrow('mortgages[0].mortgageInsurancePremiums: Schedule A line 8d not supported');
  });

  it('rejects unsupported gifts and contributions over 60% of AGI', () => {
    const yaml = returnWithWages(60_000);
    expect(() => parseReturn(yaml + gift(100, 'noncash'))).toThrow('type must be public or daf');
    expect(() => parseReturn(yaml + gift(36_000.01))).toThrow('60% of AGI');
    expectFacts(yaml + gift(36_000), { scheduleALine15: 35_700 });
  });

  it('uses the TY2024 SALT cap without OBBBA deductions and limits', () => {
    expectFacts(returnWithWages(300_000, 2024) + 'realEstateTaxes: 50000\n' + mortgage(20_000) + gift(5000), {
      scheduleALine5e: 10_000, scheduleALine15: 5000, scheduleALine18: 35_000, nonItemizerCharitableDeduction: 0,
    });
  });

  it('uses the TY2024 standard deduction without a non-itemizer charitable deduction', () => {
    expectFacts(returnWithWages(60_000, 2024) + gift(1500), {
      wantsStandardDeduction: true, nonItemizerCharitableDeduction: 0, taxableIncome: 45_400,
    });
  });

  it('does not reduce TY2024 itemized deductions in the 37% bracket', () => {
    const yaml = returnWithWages(800_000, 2024) + 'realEstateTaxes: 50000\n' + mortgage(30_000) + gift(20_000);
    expectFacts(yaml, { scheduleAItemizedWorksheetLine1: 60_000, scheduleALine18: 60_000 });
  });

  it('rounds the exact 0.5% and 5.4% products directly to whole dollars', () => {
    expectFacts(returnWithWages(60_099) + gift(1500), {
      scheduleACharityFloor: 300, scheduleALine15: 1200,
    });
    expectFacts(returnWithWages(800_000) + mortgage(16_324), {
      scheduleAItemizedWorksheetLine8: 881, scheduleALine18: 15_443,
    });
  });

  it('uses pre-limit itemizing-case QBI in the worksheet and in Form 8995', () => {
    const yaml = returnWithWages(700_000) + mortgage(150_000) + 'realEstateTaxes: 50000\n' + `form1099Divs:
  - { payer: Example REIT, ordinaryDividends: 100000, section199ADividends: 100000 }
`;
    expectFacts(yaml, {
      form8995Line11: 640_000, qualifiedBusinessIncomeDeduction: 20_000,
      scheduleAItemizedWorksheetLine3: 20_000, scheduleAItemizedWorksheetLine6: 139_400,
      scheduleAItemizedWorksheetLine8: 7528, scheduleALine18: 152_472,
    });
  });

  it('uses the selected deductions in the QBI income limit when it binds', () => {
    const yaml = returnWithWages(60_000) + `form1099Divs:
  - { payer: Example REIT, ordinaryDividends: 50000, section199ADividends: 50000 }
`;
    expectFacts(yaml + mortgage(65_000), { form8995Line11: 45_000, qualifiedBusinessIncomeDeduction: 9000 });
    expectFacts(yaml + gift(1500), { form8995Line11: 92_900, qualifiedBusinessIncomeDeduction: 10_000 });
  });
});
