import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { runCli } from '../src/cli.js';
import { loadDictionary } from '../src/dictionary.js';
import { buildGraph, concretePaths, readFact } from '../src/graph.js';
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

function graphFor(yaml: string) {
  const input = parseReturn(yaml);
  return buildGraph(loadDictionary({ taxYear: input.taxYear }), toPersister(input));
}

function expectFacts(yaml: string, expected: Record<string, number | boolean>) {
  const graph = graphFor(yaml);
  for (const [name, value] of Object.entries(expected)) {
    expect(readFact(graph, `/${name}`), name).toEqual({
      complete: true,
      value: typeof value === 'number' ? value.toFixed(2) : String(value),
    });
  }
  return graph;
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

function donatedStock(
  fairMarketValue: number, basis: number, dateAcquired = '2023-11-15', dateGiven = '2026-11-15',
) {
  return `  - organization: Example Donor Fund
    type: daf
    description: Example shares
    dateAcquired: ${dateAcquired}
    dateGiven: ${dateGiven}
    fairMarketValue: ${fairMarketValue}
    basis: ${basis}
    publiclyTraded: true
`;
}

function noncashGifts(...gifts: string[]) {
  return `charitableNoncash:\n${gifts.join('')}`;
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
    expectFacts(yaml, { charityWorksheet2Line10: 8000, scheduleALine11: 8000, scheduleALine15: 6500, wantsStandardDeduction: false });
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

  it('zeros line 12f for a cash gift when the taxpayer elects to itemize', () => {
    const yaml = returnWithWages(60_000) + 'realEstateTaxes: 3000\n' + gift(1500, 'public');
    expectFacts(yaml + 'electToItemize: false\n', {
      wantsStandardDeduction: true, nonItemizerCharitableDeduction: 1_000,
    });
    expectFacts(yaml + 'electToItemize: true\n', {
      wantsStandardDeduction: false, standardOrItemizedDeductions: 4_200, nonItemizerCharitableDeduction: 0,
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

  it('rejects unsupported gifts and carries cash contributions over the 60% limit', () => {
    const yaml = returnWithWages(60_000);
    expect(() => parseReturn(yaml + gift(100, 'noncash'))).toThrow('type must be public or daf');
    expectFacts(yaml + gift(36_000.01), { scheduleALine15: 35_700, charityCarryoverOutCash60: 0 });
    expectFacts(yaml + gift(40_000), {
      charityWorksheet2Line13: 36_000, charityWorksheet2Line14: 4000,
      scheduleALine15: 35_700, charityCarryoverOutCash60: 4300,
    });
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

describe('Schedule A charitable contribution limits', () => {
  const base = returnWithWages(300_000);
  const noCarryover = { charityCarryoverOutCapitalGain30: 0, charityCarryoverOutOther50: 0, charityCarryoverOutCash60: 0 };

  it('E1 values DAF stock at FMV, carries over the excess and the floor, and reports Section A', () => {
    const graph = expectFacts(base + 'realEstateTaxes: 50000\n' + noncashGifts(donatedStock(120_000, 20_000)), {
      charityWorksheet2Line8: 120_000, charityWorksheet2Line29: 90_000,
      charityWorksheet2Line30: 90_000, charityWorksheet2Line31: 30_000,
      scheduleACharityFloor: 1500, charityCarryoverOutCapitalGain30: 31_500,
      charityCarryoverOutOther50: 0, charityCarryoverOutCash60: 0,
      scheduleALine11: 0, scheduleALine12: 90_000, scheduleALine14: 0, scheduleALine15: 88_500,
      scheduleALine18: 128_900, taxableIncome: 171_100, tentativeTaxFromTaxableIncome: 33_662,
      form8959Line7: 900, totalTax: 34_562, form8283Required: true,
    });
    const rows = concretePaths(graph, '/charitableNoncash/*') ?? [];
    expect(rows).toHaveLength(1);
    expect(readFact(graph, `${rows[0]}/form8283Section`)).toEqual({ complete: true, value: 'A' });
  });

  it('E2 preserves the cash-only deduction below the AGI limit', () => {
    expectFacts(base + gift(10_000), {
      ...noCarryover, scheduleALine11: 10_000, scheduleALine12: 0, scheduleALine15: 8500, form8283Required: false,
    });
  });

  it('E3 applies the floor to capital gain property and loses it when there is no excess', () => {
    expectFacts(base + gift(5000) + noncashGifts(donatedStock(60_000, 20_000)), {
      ...noCarryover, charityWorksheet2Line13: 5000, charityWorksheet2Line28: 145_000,
      charityWorksheet2Line29: 90_000, charityWorksheet2Line30: 60_000,
      scheduleALine11: 5000, scheduleALine12: 60_000, scheduleALine15: 63_500,
    });
  });

  it('E4 uses basis for short-term appreciated stock and excludes noncash from Form 1040 line 12f', () => {
    expectFacts(base + noncashGifts(donatedStock(10_000, 7000, '2026-05-15')), {
      ...noCarryover, charityWorksheet2Line8: 0, charityWorksheet2Line9: 7000, scheduleALine12: 7000, scheduleALine15: 5500,
      wantsStandardDeduction: true, nonItemizerCharitableDeduction: 0, form8283Required: false,
    });
  });

  it('E5 applies the remaining floor to cash after eliminating the capital gain deduction', () => {
    expectFacts(base + gift(5000) + noncashGifts(donatedStock(1000, 200)), {
      ...noCarryover, charityFloorDisallowedCapitalGain30: 1000, charityFloorDisallowedCash60: 500,
      scheduleALine11: 5000, scheduleALine12: 1000, scheduleALine15: 4500,
    });
  });

  it('lets both kinds of noncash gifts reach the floor before cash', () => {
    expectFacts(base + gift(5000) + noncashGifts(donatedStock(1000, 200), donatedStock(400, 300, '2025-11-15')), {
      ...noCarryover, charityFloorDisallowedCapitalGain30: 1000, charityFloorDisallowedOther50: 300,
      charityFloorDisallowedCash60: 200, scheduleALine11: 5000, scheduleALine12: 1300, scheduleALine15: 4800,
    });
  });

  it('uses gross cash and other noncash on line 27 and carries the floor across categories', () => {
    expectFacts(base + gift(149_500) + noncashGifts(
      donatedStock(1000, 200), donatedStock(3000, 2000, '2025-11-15'),
    ), {
      charityWorksheet2Line16: 500, charityWorksheet2Line17: 500, charityWorksheet2Line18: 1500,
      charityWorksheet2Line27: 151_500, charityWorksheet2Line28: 0, charityWorksheet2Line30: 0,
      charityFloorDisallowedOther50: 500, charityFloorDisallowedCash60: 1000,
      charityCarryoverOutOther50: 2000, charityCarryoverOutCapitalGain30: 1000, charityCarryoverOutCash60: 1000,
      scheduleALine11: 149_500, scheduleALine12: 500, scheduleALine15: 148_500,
    });
  });

  it('applies the binding line 28 limit and carries over the cash floor when stock exceeds its limit', () => {
    expectFacts(base + gift(149_500) + noncashGifts(donatedStock(1000, 200)), {
      charityWorksheet2Line13: 149_500, charityWorksheet2Line14: 0, charityWorksheet2Line28: 500,
      charityWorksheet2Line30: 500, charityWorksheet2Line31: 500, scheduleACharityFloor: 1500,
      charityFloorDisallowedCapitalGain30: 500, charityFloorDisallowedCash60: 1000,
      charityCarryoverOutCapitalGain30: 1000, charityCarryoverOutOther50: 0, charityCarryoverOutCash60: 1000,
      scheduleALine11: 149_500, scheduleALine12: 500, scheduleALine15: 148_500,
    });
  });

  it('sums noncash cents before rounding and values donated loss property at FMV', () => {
    const itemizing = base + 'realEstateTaxes: 50000\n';
    expectFacts(itemizing + noncashGifts(donatedStock(400.25, 900), donatedStock(100.25, 900)), {
      charityWorksheet2Line8: 0, charityWorksheet2Line9: 501, form8283Required: true,
    });
    expectFacts(itemizing + noncashGifts(donatedStock(500, 900)), { form8283Required: false });
  });

  it('requires more than a year for long-term treatment', () => {
    expectFacts(base + noncashGifts(
      donatedStock(10_000, 7000, '2025-11-15'), donatedStock(10_000, 7000, '2025-11-14'),
    ), { charityWorksheet2Line8: 10_000, charityWorksheet2Line9: 7000 });
  });

  it.each([
    ['2026-02-28', 0, 7000],
    ['2026-03-01', 10_000, 0],
  ])('classifies a February 28 acquisition donated on %s', (dateGiven, capitalGainProperty, otherProperty) => {
    expectFacts(base + noncashGifts(donatedStock(10_000, 7000, '2025-02-28', dateGiven)), {
      charityWorksheet2Line8: capitalGainProperty, charityWorksheet2Line9: otherProperty,
    });
  });

  it.each([
    ['2025-02-28', 'false'],
    ['2025-03-01', 'true'],
  ])('classifies a leap-day acquisition donated on %s', (dateGiven, longTerm) => {
    const input = parseReturn(base + noncashGifts(donatedStock(10_000, 7000, '2024-02-29')));
    // TY2025 is outside the YAML scope, so test the year-independent fact directly.
    const persister = toPersister({
      ...input,
      charitableNoncash: input.charitableNoncash?.map((gift) => ({ ...gift, dateGiven })),
    });
    const graph = buildGraph(loadDictionary({ taxYear: input.taxYear }), persister);
    const [path] = concretePaths(graph, '/charitableNoncash/*/isLongTerm') ?? [];
    expect(readFact(graph, path)).toEqual({ complete: true, value: longTerm });
  });

  it('keeps the AGI-limit excess and loses the floor disallowance in a standard-deduction year', () => {
    const yaml = returnWithWages(30_000) + noncashGifts(donatedStock(20_000, 200));
    expectFacts(yaml, {
      charityWorksheet2Line30: 9_000, charityWorksheet2Line31: 11_000,
      charityFloorDisallowedCapitalGain30: 150, wantsStandardDeduction: true,
      charityCarryoverOutCapitalGain30: 11_000,
    });
  });

  it('warns on eval when carryover is computed in a standard-deduction year', () => {
    const directory = mkdtempSync(join(tmpdir(), 'engine-charity-carryover-'));
    const warning = 'Warning: charitable carryover computed in a standard-deduction year; Pub 526 special rules may change it';
    try {
      const file = join(directory, 'return.yaml');
      for (const [fmv, realEstateTaxes, expectedCarryover, expectedWarnings] of [
        [20_000, 0, '11000.00', [warning]],
        [10_000, 10_000, '1150.00', []],
        [8000, 0, '0.00', []],
      ] as const) {
        writeFileSync(file, returnWithWages(30_000) + `realEstateTaxes: ${realEstateTaxes}\n` +
          noncashGifts(donatedStock(fmv, 200)));
        const output: string[] = [];
        const stderr: string[] = [];
        runCli(['eval', file, '/charityCarryoverOutCapitalGain30'],
          (line) => output.push(line), (line) => stderr.push(line));
        expect(output).toEqual([`/charityCarryoverOutCapitalGain30\t${expectedCarryover}`]);
        expect(stderr.filter((line) => line.includes(warning))).toEqual(expectedWarnings);
      }
    } finally {
      rmSync(directory, { recursive: true });
    }
  });

  it('computes TY2024 carryovers without a floor', () => {
    const giftIn2024 = donatedStock(120_000, 20_000, '2020-11-15', '2024-11-15');
    expectFacts(returnWithWages(300_000, 2024) + noncashGifts(giftIn2024), {
      scheduleACharityFloor: 0, scheduleALine12: 90_000, scheduleALine15: 90_000,
      charityCarryoverOutCapitalGain30: 30_000, charityCarryoverOutOther50: 0, charityCarryoverOutCash60: 0,
    });
  });

  it('rejects non-50% recipients, basis elections, prior-year carryovers, and invalid gift dates', () => {
    const gifts = noncashGifts(donatedStock(1000, 200));
    expect(() => parseReturn(base + gifts.replace('type: daf', 'type: private'))).toThrow('type must be public or daf');
    expect(() => parseReturn(base + gifts + '    electBasis: true\n')).toThrow('Unknown field');
    expect(() => parseReturn(base + 'charitableCarryoverIn: { cash60: 500 }\n'))
      .toThrow('Use carryoverIn.charitable instead of charitableCarryoverIn');
    expect(() => parseReturn(base + gifts.replace('2026-11-15', '2025-11-15'))).toThrow('dateGiven must be in the tax year');
    expect(() => parseReturn(base + gifts.replace('2023-11-15', '2026-12-01'))).toThrow('dateAcquired must be on or before');
  });

  it('rejects gifts of property other than publicly traded securities', () => {
    const gifts = noncashGifts(donatedStock(1000, 200)).replace('publiclyTraded: true', 'publiclyTraded: false');
    expect(() => parseReturn(base + gifts)).toThrow(
      'charitableNoncash[0].publiclyTraded: only publicly traded securities supported (tangible or closely held property may be limited to basis; qualified appraisal needed)',
    );
  });
});
