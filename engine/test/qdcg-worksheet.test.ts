import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { XMLParser } from 'fast-xml-parser';
import { beforeAll, expect, it } from 'vitest';
import { defaultXmlDir, loadDictionary } from '../src/dictionary.js';
import type { FactDictionary } from '../src/dictionary.js';
import { buildGraph, evaluateKnockouts, readFact } from '../src/graph.js';
import { parseReturn } from '../src/input/schema.js';
import { toPersister } from '../src/input/toPersister.js';

const fixture = readFileSync(new URL('../fixtures/synthetic/single-w2-60k-ty2026.yaml', import.meta.url), 'utf8');
let dictionary: FactDictionary;

beforeAll(() => {
  dictionary = loadDictionary({ taxYear: 2026 });
});

it.each([
  {
    name: 'A: preferential income at 15%',
    wages: 200_000,
    dividends: 'ordinaryDividends: 20000, qualifiedDividends: 20000',
    lines: { 1: 203_900, 5: 183_900, 9: 0, 17: 20_000, 18: 3_000, 21: 0, 22: 36_734, 23: 39_734, 24: 41_704 },
    tax: 39_734,
  },
  {
    name: 'B: preferential income at 20%',
    wages: 600_000,
    dividends: 'ordinaryDividends: 100000, qualifiedDividends: 100000',
    lines: { 1: 683_900, 5: 583_900, 14: 545_500, 16: 0, 17: 0, 20: 100_000, 21: 20_000, 22: 173_134.25, 23: 193_134.25 },
    tax: 193_134,
  },
  {
    name: 'C: preferential income at 0%, with ordinary tax from the Tax Table',
    wages: 40_000,
    dividends: 'ordinaryDividends: 5000, qualifiedDividends: 5000',
    lines: { 1: 28_900, 5: 23_900, 8: 23_900, 9: 5_000, 22: 2_623, 24: 3_223 },
    tax: 2_623,
  },
  {
    name: 'capital gain distributions without Schedule D',
    wages: 200_000,
    dividends: 'capitalGainDistributions: 20000',
    lines: { 2: 0, 3: 20_000, 4: 20_000, 17: 20_000 },
    tax: 39_734,
  },
  {
    name: 'qualified dividends exceed taxable income',
    wages: 10_000,
    dividends: 'ordinaryDividends: 20000, qualifiedDividends: 20000',
    lines: { 1: 13_900, 4: 20_000, 5: 0, 10: 13_900, 25: 0 },
    tax: 0,
  },
  {
    name: 'preferential income spans all three rates',
    wages: 60_000,
    dividends: 'ordinaryDividends: 550000, qualifiedDividends: 550000',
    lines: { 9: 5_550, 17: 496_050, 20: 48_400, 23: 89_110.50, 25: 89_110.50 },
    tax: 89_111,
  },
  {
    name: 'ordinary tax is lower than the split computation',
    wages: 70_000,
    dividends: 'ordinaryDividends: 1, qualifiedDividends: 1',
    lines: { 18: 0.15, 23: 6_576.15, 24: 6_576, 25: 6_576 },
    tax: 6_576,
  },
])('calculates line 16 for $name', ({ wages, dividends, lines, tax }) => {
  const input = parseReturn(fixture.replace('wages: 60000', `wages: ${wages}`) +
    `form1099Divs: [{ payer: Example Fund, ${dividends} }]\n`);
  const graph = buildGraph(dictionary, toPersister(input));
  expect(readFact(graph, '/tentativeTaxFromTaxableIncome')).toEqual({ complete: true, value: tax.toFixed(2) });
  for (const [line, value] of Object.entries(lines)) {
    const path = `/qdcgLine${line}`;
    expect(readFact(graph, path), path).toEqual({ complete: true, value: value.toFixed(2) });
  }
});

it.each([
  [2026, 27_734, { 1: 153_900, 5: 133_900, 18: 3_000, 22: 24_734, 24: 29_534 }],
  [2024, 28_539, { 1: 155_400, 5: 135_400, 18: 3_000, 22: 25_538.50, 24: 30_338.50 }],
] as const)('calculates line 16 for TY%s dividends in the 15%% bracket', (taxYear, tax, lines) => {
  const input = parseReturn(fixture.replace('taxYear: 2026', `taxYear: ${taxYear}`).replaceAll('60000', '150000') +
    'form1099Divs: [{ payer: Example Fund, ordinaryDividends: 20000, qualifiedDividends: 20000 }]\n');
  const graph = buildGraph(taxYear === 2026 ? dictionary : loadDictionary({ taxYear }), toPersister(input));
  expect(readFact(graph, '/tentativeTaxFromTaxableIncome')).toEqual({ complete: true, value: tax.toFixed(2) });
  for (const [line, value] of Object.entries(lines)) {
    const path = `/qdcgLine${line}`;
    expect(readFact(graph, path), path).toEqual({ complete: true, value: value.toFixed(2) });
  }
  expect(evaluateKnockouts(graph).fired.filter(({ category }) => category === 'tax-scope')).toEqual([]);
});

it.each([
  ['qdcgWorksheet', '/qdcgLine5', 'QdcgLine5'],
  ['scheduleDTaxWorksheet', '/sdtwLine21', 'SdtwLine21'],
])('keeps the ordinary tax computation for %s identical to the single-filer branch of the original', (module, inputPath, suffix) => {
  const xml = readFileSync(join(defaultXmlDir, 'taxCalculations.xml'), 'utf8');
  const parser = new XMLParser({ preserveOrder: true, ignoreAttributes: false, parseTagValue: false });

  function derived(path: string): string {
    const fact = xml.match(new RegExp(`<Fact path="${path}">([\\s\\S]*?)</Fact>`))?.[1];
    const formula = fact?.match(/<Derived>[\s\S]*?<\/Derived>/)?.[0];
    if (!formula) throw new Error(`Missing derived formula for ${path}`);
    return formula;
  }

  // The original rate schedule switches on filing status. The worksheet copies keep only its single branch.
  function singleBranch(formula: string): string {
    const branch = formula.match(
      /<!-- SINGLE -->\s*<Case>\s*<When>\s*<Dependency module="filingStatus" path="\/isFilingStatusSingle" \/>\s*<\/When>\s*<Then>([\s\S]*?)<\/Then>\s*<\/Case>\s*<!-- MARRIED FILING SEPARATELY -->/,
    )?.[1];
    if (!branch) throw new Error('Missing single-filer branch');
    return `<Derived>${branch}</Derived>`;
  }

  // Follow the midpoint and schedule inputs in addition to comparing the final tax formulas.
  // All other references, attributes, and ordered branches are compared as written.
  for (const prefix of ['/ordinaryTaxOn', '/ordinaryRateScheduleOn', '/rounded']) {
    const taxableIncomeFact = `${prefix}TaxableIncome`;
    const worksheetFact = `${prefix}${suffix}`;
    const original = derived(taxableIncomeFact);
    const substituted = (prefix === '/ordinaryRateScheduleOn' ? singleBranch(original) : original)
      .replaceAll('<Dependency path="/taxableIncome" />', `<Dependency module="${module}" path="${inputPath}" />`)
      .replaceAll('path="/roundedTaxableIncome"', `path="/rounded${suffix}"`)
      .replaceAll('path="/ordinaryRateScheduleOnTaxableIncome"', `path="/ordinaryRateScheduleOn${suffix}"`);
    expect(parser.parse(derived(worksheetFact)), worksheetFact).toEqual(parser.parse(substituted));
    expect(derived(worksheetFact), worksheetFact).not.toContain('filingStatus');
  }
});
