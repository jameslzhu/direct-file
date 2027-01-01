import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { loadDictionary, SUPPORTED_TAX_YEARS } from '../src/dictionary.js';
import { buildGraph, readFact } from '../src/graph.js';
import { loadReturn } from '../src/load.js';
import { parseReturn } from '../src/input/schema.js';
import { toPersisterReturn } from '../src/input/toPersister.js';

const fixtureDir = fileURLToPath(new URL('./fixtures/years/', import.meta.url));
const xmlDir = join(fixtureDir, 'base');
const yamlPath = new URL('../fixtures/synthetic/single-w2-60k.yaml', import.meta.url);
const yamlForYear = (year: number) => readFileSync(yamlPath, 'utf8').replace('taxYear: 2024', `taxYear: ${year}`);

describe('tax-year dictionary overlays', () => {
  it('loads the base dictionary and TY2024 metadata by default', () => {
    const dictionary = loadDictionary({ xmlDir });
    expect(String(dictionary.getMeta())).toBe('Meta(2024)');
    expect(readFact(buildGraph(dictionary, {}), '/syntheticLimit')).toEqual({ complete: true, value: '100.00' });
  });

  it('reuses the default dictionary of a year and loads custom directories afresh', () => {
    expect(loadDictionary({ taxYear: 2026 })).toBe(loadDictionary({ taxYear: 2026 }));
    expect(loadDictionary({ taxYear: 2026 })).not.toBe(loadDictionary({ taxYear: 2025 }));
    expect(loadDictionary({ xmlDir })).not.toBe(loadDictionary({ xmlDir }));
  });

  it('replaces facts with the TY2026 overlay and uses TY2026 metadata', () => {
    const dictionary = loadDictionary({ xmlDir, taxYear: 2026, yearsDir: join(fixtureDir, 'valid') });
    expect(String(dictionary.getMeta())).toBe('Meta(2026)');
    const graph = buildGraph(dictionary, {});
    expect(readFact(graph, '/syntheticTotal')).toEqual({ complete: true, value: '200.00' });
  });

  it.each([
    ['extra', /Extra fact paths: \/unexpectedSyntheticFact/],
    ['missing', /Missing fact paths: \/syntheticCount/],
    ['unknown', /unmatched\.xml.*no base module/],
  ])('rejects the %s fixture with a specific error', (fixture, error) => {
    expect(() => loadDictionary({ xmlDir, taxYear: 2026, yearsDir: join(fixtureDir, fixture) })).toThrow(error);
  });

  it('rejects a missing overlay directory for a supported year', () => {
    expect(() => loadDictionary({ xmlDir, taxYear: 2026, yearsDir: join(fixtureDir, 'base') }))
      .toThrow(/No fact dictionary XML files for taxYear 2026/);
  });

  it('lists supported years when a return or dictionary asks for 2027', () => {
    expect(SUPPORTED_TAX_YEARS).toEqual([2024, 2025, 2026]);
    expect(() => parseReturn(yamlForYear(2027))).toThrow(/2024.*2025.*2026/);
    expect(() => loadDictionary({ xmlDir, taxYear: 2027 })).toThrow(/2024.*2025.*2026/);
  });

  it('rejects a TY2026 return with a TY2024 dictionary', () => {
    expect(() => loadReturn(yamlForYear(2026), loadDictionary()))
      .toThrow(/Tax dictionary \/taxYear is 2024.*requires TY2026/);
  });

  it('preserves TY2026 alongside the graph facts in the persister document', () => {
    const input = parseReturn(yamlForYear(2026));
    expect(input.taxYear).toBe(2026);
    const { taxYear, facts } = toPersisterReturn(input);
    expect(taxYear).toBe(2026);
    expect(facts).toHaveProperty('/filingStatus');
    expect(facts).not.toHaveProperty('/taxYear');
  });

  it.each([
    ['wasK12Educators', 'tpDid'],
    ['hadStudentLoanInterestPayments', true],
  ] as const)('rejects answers.%s for TY2026 and accepts the TY2024 answer', (answer, value) => {
    const suffix = `\nanswers:\n  ${answer}: ${value}\n`;
    expect(() => parseReturn(yamlForYear(2026) + suffix))
      .toThrow(`answers.${answer}: ${value} is not supported for 2026 yet`);
    expect(parseReturn(yamlForYear(2024) + suffix).answers?.[answer]).toBe(value);
  });

  it.each([
    ['hasFamilyAndHousehold', 'true', 'true is not supported yet'],
    ['hasSelfReportedContributions', 'true', "Unknown field 'answers.hasSelfReportedContributions'"],
  ])('keeps answers.%s unsupported for TY2026', (answer, value, error) => {
    expect(() => parseReturn(`${yamlForYear(2026)}\nanswers:\n  ${answer}: ${value}\n`)).toThrow(error);
  });
});
