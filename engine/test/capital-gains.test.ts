import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeAll, expect, it } from 'vitest';
import { runCli } from '../src/cli.js';
import { loadDictionary } from '../src/dictionary.js';
import type { FactDictionary } from '../src/dictionary.js';
import { buildGraph, concretePaths, readFact } from '../src/graph.js';
import type { FactGraph } from '../src/graph.js';
import { parseReturn } from '../src/input/schema.js';
import { toPersister } from '../src/input/toPersister.js';

const fixture = readFileSync(new URL('../fixtures/synthetic/single-w2-60k-ty2026.yaml', import.meta.url), 'utf8');
const baseLot = 'description: EXAMPLE FUND, dateAcquired: various, dateSold: 2026-10-01';
let dictionary: FactDictionary;

beforeAll(() => {
  dictionary = loadDictionary({ taxYear: 2026 });
});

function brokerSales(...lots: string[]): string {
  return `form1099Bs: [{ broker: Example Brokerage, lots: [${lots.map((lot) => `{${baseLot}, ${lot}}`).join(', ')}] }]\n`;
}

function returnWith(sales: string, wages = 100_000): string {
  return fixture.replaceAll('60000', String(wages)) + sales;
}

function graphWith(sales: string, wages?: number): FactGraph {
  return buildGraph(dictionary, toPersister(parseReturn(returnWith(sales, wages))));
}

function expectFacts(graph: FactGraph, facts: Record<string, string | number>, prefix = '/'): void {
  for (const [name, value] of Object.entries(facts)) {
    const path = prefix + name;
    expect(readFact(graph, path), path).toEqual({
      complete: true,
      value: typeof value === 'number' ? value.toFixed(2) : value,
    });
  }
}

function evalReturn(yaml: string, ...paths: string[]) {
  const directory = mkdtempSync(join(tmpdir(), 'engine-capital-gains-'));
  try {
    const file = join(directory, 'return.yaml');
    writeFileSync(file, yaml);
    const output: string[] = [];
    const diagnostics: string[] = [];
    runCli(['eval', file, ...paths], (line) => output.push(line), (line) => diagnostics.push(line));
    return { output, diagnostics };
  } finally {
    rmSync(directory, { recursive: true });
  }
}

const collectible = 'proceeds: 30000, reportedBasis: 10000, term: long, basisReportedToIrs: true, collectible: true';
const shortLoss = 'proceeds: 0, reportedBasis: 10000, term: short, basisReportedToIrs: true';

it.each([
  ['proceeds: 9000, reportedBasis: 10000, term: short, basisReportedToIrs: true, washSaleDisallowed: 1000', 'A', 'W', 10_000, 1_000, 0],
  ['proceeds: 5000, reportedBasis: 0, correctBasis: 4950, term: short, basisReportedToIrs: false', 'B', 'B', 4_950, 0, 50],
  ['proceeds: 5000, reportedBasis: 3500, correctBasis: 4500, term: long, basisReportedToIrs: false, sellingExpenses: 25', 'E', 'BE', 4_500, -25, 475],
  [collectible, 'D', 'C', 10_000, 0, 20_000],
] as const)('calculates Form 8949 for %s', (lot, box, code, basis, columnG, gain) => {
  const graph = graphWith(brokerSales(lot));
  const [path] = concretePaths(graph, '/form8949Lots/*') ?? [];
  expectFacts(graph, { box, code, basis, columnG, gain }, `${path}/`);
  if (box === 'D') expectFacts(graph, { scheduleDLine18: 20_000 });
});

it.each([
  // Form 8960 line 16 is the lesser of line 12 ($50,000 gain) and line 15 ($230,000 - $200,000).
  // Line 17 is $30,000 × 3.8% = $1,140.
  [180_000, 230_000, 1_140],
  // At $150,000 MAGI, line 15 is zero, so Form 8960 line 17 is $0.
  [100_000, 150_000, 0],
] as const)('calculates NIIT on wages of $%i plus a $50,000 gain', (wages, agi, tax) => {
  const sales = brokerSales('proceeds: 60000, reportedBasis: 10000, term: long, basisReportedToIrs: true');
  const niitPath = '/hasInterestIncomeAndAgiAboveThresholdForSingleOrHoh';
  const { output, diagnostics } = evalReturn(returnWith(sales, wages),
    '/agi', niitPath, '/form8960Line17');
  expect(output).toEqual([
    `/agi\t${agi.toFixed(2)}`,
    `${niitPath}\tfalse`,
    `/form8960Line17\t${tax.toFixed(2)}`,
  ]);
  expect(diagnostics.filter((line) => line.startsWith('Warning: DF tax-scope'))).toEqual([]);
}, 10_000);

it('uses the whole-dollar Schedule D total in Form 1040 and QDCG', () => {
  const graph = graphWith(brokerSales(
    'proceeds: 30000.40, reportedBasis: 10000, term: long, basisReportedToIrs: true',
  ), 50_000);
  expectFacts(graph, {
    scheduleDLine15: 20_000, scheduleDLine16: 20_000, capitalGainsOrLosses: 20_000,
    qdcgLine3: 20_000, qdcgLine5: 33_900, tentativeTaxFromTaxableIncome: 4_491,
  });
});

it('completes total tax with one covered long-term capital loss', () => {
  const graph = graphWith(brokerSales(
    'proceeds: 1000, reportedBasis: 6000, term: long, basisReportedToIrs: true',
  ), 60_000);
  // Deduct the $3,000 limited loss and $16,100 standard deduction from $60,000.
  // The $40,900 taxable income uses the $40,925 tax-table midpoint and yields $4,663.
  expectFacts(graph, {
    scheduleDLine16: -5_000, scheduleDLine21: -3_000, taxableIncome: 40_900,
    totalTax: 4_663, totalTaxIsIncomplete: 'false',
  });
});

it('adds lots with cents before rounding Schedule D lines 7 and 15 separately', () => {
  const short = 'proceeds: 1000.60, reportedBasis: 1001, term: short, basisReportedToIrs: true';
  const long = 'proceeds: 1000.40, reportedBasis: 0, term: long, basisReportedToIrs: true, collectible: true';
  const graph = graphWith(brokerSales(short, short, long));
  expectFacts(graph, { scheduleDLine7: -1, scheduleDLine15: 1_000, scheduleDLine16: 999,
    rateGain28Line6: -1, sdtwLine7: 999 });
});

it.each([
  [100_000, 3_000],
  [18_100, 4_000],
] as const)('splits carryovers with short- and long-term losses on wages of $%i', (wages, longCarryover) => {
  const graph = graphWith(brokerSales(
    'proceeds: 0, reportedBasis: 1000, term: short, basisReportedToIrs: true',
    'proceeds: 0, reportedBasis: 5000, term: long, basisReportedToIrs: true',
  ), wages);
  expectFacts(graph, {
    scheduleDLine21: -3_000, shortTermCapitalLossCarryover: 0, longTermCapitalLossCarryover: longCarryover,
  });
});

it('reports a short-term collectible in box A with code C and excludes it from the 28% worksheet', () => {
  const graph = graphWith(brokerSales(collectible.replace('term: long', 'term: short')));
  const [lot] = concretePaths(graph, '/form8949Lots/*') ?? [];
  expectFacts(graph, { box: 'A', code: 'C', columnG: 0 }, `${lot}/`);
  expectFacts(graph, { rateGain28Line1: 0 });
});

it('subtracts long-term carryover and collectible loss from box 2d gains', () => {
  const graph = graphWith(brokerSales(
    'proceeds: 0, reportedBasis: 1000, term: long, basisReportedToIrs: true, collectible: true',
  ) + 'form1099Divs: [{ payer: Example Fund, capitalGainDistributions: 6000, collectiblesGain: 6000 }]\n' +
    'carryoverIn: { schemaVersion: 1, fromTaxYear: 2025, capitalLoss: { longTerm: 2000 } }\n');
  expectFacts(graph, { rateGain28Line1: -1_000, rateGain28Line5: -2_000, scheduleDLine18: 3_000 });
});

it('skips Schedule D lines 18 and 19 when net long-term gains are negative', () => {
  const graph = graphWith(brokerSales(
    'proceeds: 0, reportedBasis: 8000, term: long, basisReportedToIrs: true',
  ) + 'form1099Divs: [{ payer: Example Fund, capitalGainDistributions: 5000, unrecapturedSection1250Gain: 4000 }]\n');
  expectFacts(graph, {
    scheduleDLine15: -3_000, scheduleDLine16: -3_000, scheduleDLine17: 'false',
    scheduleDLine18: 0, scheduleDLine19: 0, sdtwUseWorksheet: 'false',
  });
  expect(readFact(graph, '/tentativeTaxFromTaxableIncome')).toEqual(readFact(graph, '/ordinaryTaxOnTaxableIncome'));
});

it('taxes the 28% gain at the lower ordinary rate (line 42 = 0)', () => {
  const graph = graphWith(brokerSales(collectible), 100_000);
  expectFacts(graph, { sdtwUseWorksheet: 'true', sdtwLine42: 0, tentativeTaxFromTaxableIncome: 17_570 });
});

it('eval warns about both holding-period mismatches and uses the supplied terms', () => {
  const sale = 'proceeds: 1000, reportedBasis: 0, basisReportedToIrs: true';
  const sales = brokerSales(
    `${sale}, term: short`,
    `${sale}, term: long`,
    `${sale}, term: short`,
    `${sale}, term: long`,
    `${sale}, term: long`,
  ).replace('dateAcquired: various', 'dateAcquired: 2025-09-30')
    .replace('dateAcquired: various', 'dateAcquired: 2025-10-01')
    .replace('dateAcquired: various', 'dateAcquired: 2025-10-01')
    .replace('dateAcquired: various', 'dateAcquired: 2025-09-30');
  const { output, diagnostics } = evalReturn(returnWith(sales), '/scheduleDLine7', '/scheduleDLine15');
  expect(output).toEqual(['/scheduleDLine7\t2000.00', '/scheduleDLine15\t3000.00']);
  const warnings = diagnostics.filter((line) => line.includes('holding period'));
  expect(warnings).toHaveLength(2);
  expect(warnings[0]).toContain('marked short-term');
  expect(warnings[1]).toContain('marked long-term');
  for (const warning of warnings) {
    expect(warning).toMatch(/^Warning: .*Wash-sale tacking and inheritance/);
  }
}, 10_000);

it('caps a Schedule D loss and computes its short-term carryover', () => {
  const graph = graphWith(brokerSales(
    shortLoss,
    'proceeds: 3000, reportedBasis: 1000, term: long, basisReportedToIrs: true',
  ));
  expectFacts(graph, {
    scheduleDLine7: -10_000,
    scheduleDLine15: 2_000,
    scheduleDLine16: -8_000,
    scheduleDLine21: -3_000,
    agi: 97_000,
    taxableIncome: 80_900,
    tentativeTaxFromTaxableIncome: 12_516,
    shortTermCapitalLossCarryover: 5_000,
    longTermCapitalLossCarryover: 0,
  });
});

it('applies input carryovers and calculates the split of the remaining loss', () => {
  const graph = graphWith(brokerSales('proceeds: 1000, reportedBasis: 0, term: short, basisReportedToIrs: true') +
    'carryoverIn: { schemaVersion: 1, fromTaxYear: 2025, capitalLoss: { shortTerm: 4000, longTerm: 6000 } }\n');
  expectFacts(graph, {
    scheduleDLine6: 4_000,
    scheduleDLine7: -3_000,
    scheduleDLine14: 6_000,
    shortTermCapitalLossCarryover: 0,
    longTermCapitalLossCarryover: 6_000,
  });
});

it('preserves the loss carryover when income before the loss is less than deductions', () => {
  const graph = graphWith(brokerSales(shortLoss), 10_000);
  expectFacts(graph, { scheduleDLine21: -3_000, taxableIncome: 0, shortTermCapitalLossCarryover: 10_000 });
});

it('routes non-broker sales to boxes C and F and accepts a known basis when box 1e is absent', () => {
  const graph = graphWith(`otherSales: [
    {${baseLot}, proceeds: 1000, reportedBasis: null, correctBasis: 750, term: short},
    {${baseLot}, proceeds: 1000, reportedBasis: 600, term: long},
  ]\n`);
  const [short, long] = concretePaths(graph, '/form8949Lots/*') ?? [];
  expectFacts(graph, { box: 'C', gain: 250 }, `${short}/`);
  expectFacts(graph, { box: 'F', gain: 400 }, `${long}/`);
  expectFacts(graph, { scheduleDLine3: 250, scheduleDLine10: 400 });
});

it.each([
  ['proceeds: 9000, reportedBasis: 10000, term: short, basisReportedToIrs: true, washSaleDisallowed: 1000.01', /must not exceed the lot's loss/],
  ['proceeds: 1000, reportedBasis: 1000, basisReportedToIrs: true', /term must be short or long/],
] as const)('rejects invalid lot input %s', (lot, error) => {
  expect(() => parseReturn(returnWith(brokerSales(lot)))).toThrow(error);
});

it('reports an incorrect covered basis with a column (g) adjustment', () => {
  const graph = graphWith(brokerSales(
    'proceeds: 5000, reportedBasis: 3500, correctBasis: 4500, term: long, basisReportedToIrs: true',
  ));
  const [lot] = concretePaths(graph, '/form8949Lots/*') ?? [];
  expectFacts(graph, { box: 'D', code: 'B', basis: 3_500, columnG: -1_000, gain: 500 }, `${lot}/`);
});

it('rejects net capital gains above the Form 8615 threshold for a young filer', () => {
  const yaml = returnWith(brokerSales(collectible)).replace(/dateOfBirth: .*$/m, 'dateOfBirth: 2006-01-01');
  expect(() => parseReturn(yaml)).toThrow(/Form 8615/);
});

it('reduces collectibles gains by short-term losses before taxing them at up to 28%', () => {
  const graph = graphWith(brokerSales(
    collectible,
    'proceeds: 5000, reportedBasis: 10000, term: short, basisReportedToIrs: true',
  ));
  expectFacts(graph, { rateGain28Line1: 20_000, rateGain28Line6: -5_000, scheduleDLine18: 15_000 });
});

it('includes box 2d in the 28% worksheet and floors its net gain at zero', () => {
  const distributions =
    'form1099Divs: [{ payer: Example Fund, capitalGainDistributions: 10000, collectiblesGain: 3000 }]\n';
  expectFacts(graphWith(distributions), { scheduleDLine13: 10_000, rateGain28Line4: 3_000, scheduleDLine18: 3_000 });
  const graph = graphWith(distributions + brokerSales(
    'proceeds: 5000, reportedBasis: 10000, term: long, basisReportedToIrs: true, collectible: true',
  ));
  expectFacts(graph, { rateGain28Line1: -5_000, rateGain28Line4: 3_000, scheduleDLine18: 0 });
});

it('includes box 2b in the unrecaptured section 1250 worksheet', () => {
  const distributions =
    'form1099Divs: [{ payer: Example Fund, capitalGainDistributions: 10000, unrecapturedSection1250Gain: 4000 }]\n';
  const graph = graphWith(distributions);
  expectFacts(graph, { scheduleDLine13: 10_000, unrecaptured1250Line11: 4_000, scheduleDLine19: 4_000 });
  expect(readFact(graph, '/capitalGainsScheduleDNotRequired')).toEqual({ complete: true, value: 'false' });
  const withLosses = graphWith(distributions + brokerSales(
    'proceeds: 5000, reportedBasis: 6000, term: long, basisReportedToIrs: true, collectible: true',
  ) + 'carryoverIn: { schemaVersion: 1, fromTaxYear: 2025, capitalLoss: { shortTerm: 1500, longTerm: 500 } }\n');
  expectFacts(withLosses, { unrecaptured1250Line17: 3_000, scheduleDLine19: 1_000 });
});

it('D1 taxes a long-term collectibles gain at 28%', () => {
  const graph = graphWith(brokerSales(collectible), 300_000);
  expectFacts(graph, { taxableIncome: 303_900, tentativeTaxFromTaxableIncome: 73_734 });
  expectFacts(graph, {
    7: 20_000, 9: 20_000, 10: 20_000, 11: 20_000, 13: 0, 18: 283_900,
    19: 201_775, 21: 283_900, 29: 20_000, 30: 0, 42: 20_000, 43: 5_600,
    44: 68_134.25, 45: 73_734.25, 46: 75_134.25, 47: 73_734.25,
  }, '/sdtwLine');
});

it('D2 stacks 15%, 25%, and 28% gains over ordinary income', () => {
  const dividends = 'form1099Divs: [{ payer: Example Fund, ordinaryDividends: 5000, qualifiedDividends: 5000, ' +
    'capitalGainDistributions: 4000, unrecapturedSection1250Gain: 4000 }]\n';
  const graph = graphWith(dividends + brokerSales(
    'proceeds: 50000, reportedBasis: 20000, term: long, basisReportedToIrs: true',
    'proceeds: 20000, reportedBasis: 10000, term: long, basisReportedToIrs: true, collectible: true',
  ), 300_000);
  expectFacts(graph, {
    scheduleDLine15: 44_000, scheduleDLine18: 10_000, scheduleDLine19: 4_000,
    taxableIncome: 332_900, tentativeTaxFromTaxableIncome: 77_184,
  });
  expectFacts(graph, {
    6: 5_000, 9: 44_000, 10: 49_000, 11: 14_000, 12: 14_000, 13: 35_000,
    14: 297_900, 17: 49_450, 21: 283_900, 22: 0, 23: 35_000, 29: 49_000, 30: 35_000,
    31: 5_250, 35: 4_000, 39: 4_000, 40: 1_000, 42: 10_000, 43: 2_800,
    44: 68_134.25, 45: 77_184.25, 46: 85_284.25, 47: 77_184.25,
  }, '/sdtwLine');
});

it('D3 routes qualified dividends to the QDCG worksheet without special-rate gains', () => {
  const graph = graphWith(
    'form1099Divs: [{ payer: Example Fund, ordinaryDividends: 20000, qualifiedDividends: 20000 }]\n',
    200_000,
  );
  expectFacts(graph, { sdtwUseWorksheet: 'false', qdcgLine25: 39_734, tentativeTaxFromTaxableIncome: 39_734 });
});

it('separates short-term gains from preferential gains when Schedule D routes to QDCG', () => {
  const graph = graphWith(brokerSales(
    'proceeds: 15000, reportedBasis: 10000, term: short, basisReportedToIrs: true',
    'proceeds: 30000, reportedBasis: 10000, term: long, basisReportedToIrs: true',
  ));
  expectFacts(graph, { scheduleDLine16: 25_000, qdcgLine3: 20_000, qdcgLine5: 88_900, sdtwUseWorksheet: 'false' });
});

it('skips the preferential-rate lines when all taxable income fits below the 0% threshold', () => {
  const graph = graphWith(brokerSales(collectible), 40_000);
  expectFacts(graph, { sdtwUseWorksheet: 'true', sdtwLine21: 43_900, sdtwLine42: 0, sdtwLine43: 0 });
  expect(readFact(graph, '/sdtwLine47')).toEqual(readFact(graph, '/ordinaryTaxOnTaxableIncome'));
});
