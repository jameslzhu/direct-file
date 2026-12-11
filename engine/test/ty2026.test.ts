import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { loadDictionary } from '../src/dictionary.js';
import type { FactDictionary } from '../src/dictionary.js';
import { buildGraph, evaluateKnockouts, readFact } from '../src/graph.js';
import type { FactGraph } from '../src/graph.js';
import { parseReturn } from '../src/input/schema.js';
import { toPersister } from '../src/input/toPersister.js';
import { literalsInFile } from '../scripts/constants-inventory.js';
import bracketTables from './fixtures/rp-25-32-tables.json';

function fixture(name: string) {
  return parseReturn(readFileSync(new URL(`../fixtures/synthetic/${name}.yaml`, import.meta.url), 'utf8'));
}

function expectDollars(graph: FactGraph, path: string, dollars: number) {
  expect(readFact(graph, path), path).toEqual({ complete: true, value: dollars.toFixed(2) });
}

describe('TY2026 single-filer ordinary tax', () => {
  let dictionary: FactDictionary;
  const single = fixture('single-w2-60k-ty2026');

  beforeAll(() => {
    dictionary = loadDictionary({ taxYear: single.taxYear });
  });

  it.each([
    ['single-w2-60k-ty2026', 43_900, 43_925, 5_023, 5_023],
    // Form 8959 line 7 is ($400,000 - $200,000) × 0.9% = $1,800, carried via Schedule 2 line 21 to Form 1040 line 23.
    ['single-w2-400k-ty2026', 383_900, 383_900, 103_134, 104_934],
  ])('calculates tax for %s', (name, taxableIncome, scheduleIncome, ordinaryTax, totalTax) => {
    const graph = buildGraph(dictionary, toPersister(fixture(name)));
    expectDollars(graph, '/taxableIncome', taxableIncome);
    expectDollars(graph, '/roundedTaxableIncome', scheduleIncome);
    expectDollars(graph, '/tentativeTaxFromTaxableIncome', ordinaryTax);
    expectDollars(graph, '/totalTax', totalTax);
  });

  it.each([
    { count: 2, wages: 90_000, fires: false },
    { count: 3, wages: 70_000, fires: true },
  ])('uses the TY2026 Social Security wage base for $count W-2s at $wages each', ({ count, wages, fires }) => {
    const graph = buildGraph(dictionary, toPersister({
      ...single,
      w2s: Array.from({ length: count }, (_, index) => ({
        ...single.w2s[0],
        employer: `Example Employer ${index + 1}`,
        wages,
        socialSecurityWages: wages,
        medicareWages: wages,
      })),
    }));
    const path = '/anyFilerExceedsMaxOasdiWages';
    expect(readFact(graph, path)).toEqual({ complete: true, value: String(fires) });
    expect(evaluateKnockouts(graph).fired.some((check) => check.path === path)).toBe(fires);
  });

  it.each([
    [50_399, 50_375, 5_797],
    [50_400, 50_425, 5_806],
    [99_999, 99_975, 16_707],
    [100_000, 100_000, 16_712],
    [700_000, 700_000, 214_957],
  ])('taxes $%i of taxable income using the schedule at $%i', (taxableIncome, scheduleIncome, tax) => {
    const wages = taxableIncome + 16_100;
    const graph = buildGraph(dictionary, toPersister({
      ...single,
      w2s: [{ ...single.w2s[0], wages }],
    }));
    expectDollars(graph, '/taxableIncome', taxableIncome);
    expectDollars(graph, '/roundedTaxableIncome', scheduleIncome);
    expectDollars(graph, '/totalTax', tax);
  });
});

describe('TY2026 HOH and QSS ordinary tax', () => {
  let dictionary: FactDictionary;
  const single = fixture('single-w2-60k-ty2026');

  beforeAll(() => {
    dictionary = loadDictionary({ taxYear: 2026 });
  });

  it.each([
    ['headOfHousehold', 24_150, 395_850, 105_509],
    ['qualifiedSurvivingSpouse', 32_200, 387_800, 78_268],
  ])('calculates ordinary tax for %s', (filingStatus, deduction, taxableIncome, tax) => {
    const facts = toPersister({
      ...single,
      w2s: [{ ...single.w2s[0], wages: taxableIncome + deduction }],
    });
    facts['/filingStatus'] = {
      $type: 'gov.irs.factgraph.persisters.EnumWrapper',
      item: { enumOptionsPath: '/filingStatusOptions', value: [filingStatus] },
    };
    const graph = buildGraph(dictionary, facts);
    expectDollars(graph, '/taxableIncome', taxableIncome);
    expectDollars(graph, '/tentativeTaxFromTaxableIncome', tax);
  });
});

it('matches all 48 ordinary bracket constants to the Rev. Proc. 2025-32 table transcription', () => {
  const xml = readFileSync(new URL('../years/2026/yearConstants.xml', import.meta.url), 'utf8');
  const actual = literalsInFile('yearConstants.xml', xml)
    .filter(({ path }) => path.startsWith('/ordinaryRate'))
    .map(({ path, tag, value }) => [path, tag, Number(value)]);
  const expected = Object.entries(bracketTables).flatMap(([status, { ceilings, baseTaxes }]) => [
    ...ceilings.map((value, index) => [`/ordinaryRate${status}Bracket${index + 1}Ceiling`, 'Dollar', value]),
    ...baseTaxes.map((value, index) => [`/ordinaryRate${status}Bracket${index + 2}BaseTax`, 'Dollar', value]),
  ]);
  expect(actual.sort()).toEqual(expected.sort());
});

// Below $100,000 the schedule sees the tax-table row midpoint, even when
// taxable income equals a bracket ceiling. At higher incomes it sees the exact amount.
describe.each([
  {
    year: 2024 as const,
    deduction: 14_600,
    rows: [
      [11_600, 1_163, 1_163],
      [47_150, 5_432, 5_432],
      [100_525, 17_169, 17_169],
      [191_950, 39_111, 39_111],
      [243_725, 55_679, 55_679],
      [609_350, 183_647, 183_648],
    ],
  },
  {
    year: 2026 as const,
    deduction: 16_100,
    rows: [
      [12_400, 1_243, 1_243],
      [50_400, 5_806, 5_806],
      [105_700, 17_966, 17_966],
      [201_775, 41_024, 41_024],
      [256_225, 58_448, 58_448],
      [640_600, 192_979, 192_980],
    ],
  },
])('TY$year single-filer bracket ceilings', ({ year, deduction, rows }) => {
  let dictionary: FactDictionary;
  const single = fixture(year === 2024 ? 'single-w2-60k' : 'single-w2-60k-ty2026');

  beforeAll(() => {
    dictionary = loadDictionary({ taxYear: year });
  });

  it.each(rows)('calculates tax at $%i and one dollar above', (ceiling, taxAtCeiling, taxAboveCeiling) => {
    for (const [income, tax] of [[ceiling, taxAtCeiling], [ceiling + 1, taxAboveCeiling]]) {
      const graph = buildGraph(dictionary, toPersister({
        ...single,
        w2s: [{ ...single.w2s[0], wages: income + deduction }],
      }));
      expectDollars(graph, '/taxableIncome', income);
      expectDollars(graph, '/tentativeTaxFromTaxableIncome', tax);
    }
  });
});
