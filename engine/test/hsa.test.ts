import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { runCli } from '../src/cli.js';
import { loadDictionary } from '../src/dictionary.js';
import { buildGraph, readFact } from '../src/graph.js';
import { parseReturn } from '../src/input/schema.js';
import { toPersister } from '../src/input/toPersister.js';

const example = readFileSync(new URL('../fixtures/synthetic/single-w2-400k-ty2026.yaml', import.meta.url), 'utf8');
const base = example.replaceAll('400000', '200000').replace('7600', '2900');
const dictionary = loadDictionary({ taxYear: 2026 });

function graphFor(yaml: string) {
  return buildGraph(dictionary, toPersister(parseReturn(yaml)));
}

function hsa({ box12W = 0, personal = 0, months = 12, dob = '1990-01-01', coverage = 'selfOnly' } = {}) {
  return base.replace('1990-01-01', dob) + `    box12W: ${box12W}
hsa:
  coverage: ${coverage}
  monthsCovered: ${months}
  personalContributions: ${personal}
${months < 12 ? '  coveredOnDecember1: false\n' : ''}`;
}

const limit = '/primaryFiler/hsaTotalContributionLimit';
const deduction = '/primaryFiler/hsaTotalDeductibleAmount';
const excess = 'excess HSA contributions: withdraw before the deadline; Form 5329 not supported';
const dollars = (amount: number) => ({ complete: true, value: amount.toFixed(2) });

describe('Form 8889', () => {
  it('H4: gives a single filer born in 1970 a $5,400 self-only limit in TY2026', () => {
    const graph = graphFor(hsa({ box12W: 5400, dob: '1970-06-01' }));
    expect(readFact(graph, limit)).toEqual(dollars(5400));
    expect(readFact(graph, '/primaryFiler/hsaContributionLimitExceeded')).toEqual({ complete: true, value: 'false' });
  });

  it('H1: W-2 payroll contributions do not change total tax', () => {
    const graph = graphFor(hsa({ box12W: 4400 }));
    expect(readFact(graph, deduction)).toEqual(dollars(0));
    expect(readFact(graph, '/totalTax')).toEqual(readFact(graphFor(base), '/totalTax'));
  });

  it('sums Box 12 code W across forms before rounding the total', () => {
    const yaml = hsa({ box12W: 2000.49 }).replace('hsa:', `  - employer: Second Employer
    wages: 0
    federalWithholding: 0
    socialSecurityWages: 0
    medicareWages: 0
    box12W: 2000.49
hsa:`);
    expect(readFact(graphFor(yaml), '/primaryFiler/hsaContributionsW2sTotal')).toEqual(dollars(4001));
  });

  it('H2: deducts eligible personal contributions from AGI', () => {
    const graph = graphFor(hsa({ box12W: 3000, personal: 1400 }));
    expect(readFact(graph, deduction)).toEqual(dollars(1400));
    expect(readFact(graph, '/agi')).toEqual(dollars(198600));
  });

  it('H3: rejects personal contributions when payroll has already reached the limit', () => {
    expect(() => graphFor(hsa({ box12W: 4400, personal: 1000 }))).toThrow(excess);
    expect(() => graphFor(hsa({ box12W: 4400, personal: 0.01 }))).toThrow(excess);
  });

  it('H5: prorates six months of self-only coverage and rejects an excess', () => {
    const graph = graphFor(hsa({ months: 6, personal: 2200 }));
    expect(readFact(graph, limit)).toEqual(dollars(2200));
    expect(readFact(graph, deduction)).toEqual(dollars(2200));
    expect(() => graphFor(hsa({ months: 6, personal: 2201 }))).toThrow(excess);
  });

  it('requires December 1 eligibility for partial-year coverage and applies the testing period', () => {
    const partial = hsa({ months: 7, box12W: 3000 });
    expect(() => graphFor(partial)).toThrow(excess);
    expect(readFact(graphFor(partial.replace('box12W: 3000', 'box12W: 2567')), limit)).toEqual(dollars(2567));
    expect(() => graphFor(partial.replace('  coveredOnDecember1: false\n', ''))).toThrow('hsa.coveredOnDecember1');
    expect(() => graphFor(partial.replace('coveredOnDecember1: false', 'coveredOnDecember1: "false"')))
      .toThrow('hsa.coveredOnDecember1 must be a boolean');

    const directory = mkdtempSync(join(tmpdir(), 'engine-hsa-'));
    try {
      const file = join(directory, 'return.yaml');
      writeFileSync(file, partial.replace('coveredOnDecember1: false', 'coveredOnDecember1: true'));
      const output: string[] = [];
      const stderr: string[] = [];
      runCli(['eval', file, limit], (line) => output.push(line), (line) => stderr.push(line));
      expect(output).toEqual([`${limit}\t4400.00`]);
      expect(stderr).toContain('HSA last-month rule used: you must stay HSA-eligible through December 31, 2027 (testing period) or the extra contribution becomes income plus 10% tax in that year');
      for (const field of ['priorYearExcess', 'priorYearTestingPeriodIncome', 'archerMsa', 'qualifiedHsaFundingDistribution', 'medicare']) {
        expect(stderr).toContain(`  hsa.${field}: false`);
      }
    } finally {
      rmSync(directory, { recursive: true });
    }
  });

  it('allows the full-year family limit', () => {
    expect(readFact(graphFor(hsa({ box12W: 8750, coverage: 'family' })), limit)).toEqual(dollars(8750));
  });

  it('prorates the base limit and age-55 catch-up for six months', () => {
    expect(readFact(graphFor(hsa({ months: 6, box12W: 2700, dob: '1970-06-01' })), limit)).toEqual(dollars(2700));
  });

  it('requires HSA coverage when Box 12 code W has a positive amount', () => {
    expect(() => parseReturn(base + '    box12W: 1\n')).toThrow('hsa coverage is required');
  });

  it.each(['priorYearExcess', 'priorYearTestingPeriodIncome'])('rejects unsupported HSA activity in %s', (field) => {
    expect(() => parseReturn(hsa() + `  ${field}: true\n`)).toThrow(`hsa.${field} not supported`);
    expect(() => parseReturn(hsa() + `  ${field}: false\n`)).not.toThrow();
  });

  it('H6: qualified normal distributions leave income unchanged and nonqualified distributions error', () => {
    const yaml = hsa() + '  distributions: [{ gross: 1000, qualifiedExpenses: 1000, code: 1 }]\n';
    const graph = graphFor(yaml);
    expect(readFact(graph, '/primaryFiler/totalHsaDistributions')).toEqual(dollars(1000));
    expect(readFact(graph, '/primaryFiler/taxableHsaDistributionTotal')).toEqual(dollars(0));
    expect(readFact(graph, '/agi')).toEqual(readFact(graphFor(base), '/agi'));
    expect(() => graphFor(yaml.replace('qualifiedExpenses: 1000', 'qualifiedExpenses: 900')))
      .toThrow('nonqualified HSA distributions not supported');
    expect(() => graphFor(yaml.replace('code: 1', 'code: 2')))
      .toThrow('only normal HSA distributions (1099-SA code 1) are supported');
  });

  it.each([['1971-12-31', 5400], ['1972-01-01', 4400]] as const)(
    'calculates the age-55 catch-up at December 31 for a filer born %s',
    (dob, expected) => {
      expect(readFact(graphFor(hsa({ personal: 1, dob })), limit)).toEqual(dollars(expected));
    },
  );
});
