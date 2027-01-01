import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { runCli } from '../src/cli.js';
import { loadDictionary } from '../src/dictionary.js';
import { concretePaths, evaluateKnockouts, readFact } from '../src/graph.js';
import { parseReturn } from '../src/input/schema.js';
import { expectFacts, graphFor } from './helpers.js';

const baseReturn = readFileSync(new URL('../fixtures/synthetic/single-w2-400k-ty2026.yaml', import.meta.url), 'utf8');

function splitRollover(destinations: string, fields = '') {
  return `
retirementDistributions:
  - payer: Example 401k Plan
    gross: 100000
    afterTaxBasis: 20000
    code: G
    date: 2026-03-01
${fields ? `    ${fields}\n` : ''}    destinations:
${destinations}
`;
}

function educationDistribution(expenses: number, earnings = 4000) {
  return `
qualifiedEducationExpenses: ${expenses}
form1099Qs:
  - payer: Example 529
    gross: 10000
    earnings: ${earnings}
    basis: ${10000 - earnings}
`;
}

function basisWarningFor(yaml: string): string[] {
  const directory = mkdtempSync(join(tmpdir(), 'rollover-test-'));
  try {
    const file = join(directory, 'return.yaml');
    writeFileSync(file, yaml);
    const warnings: string[] = [];
    runCli(['eval', file, '/taxablePensionsAndAnnuities'], () => {}, (line) => warnings.push(line));
    return warnings.filter((line) => line.includes('after-tax amount rolled to a traditional IRA creates IRA basis'));
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

describe('Notice 2014-54 and Form 1040 lines 5a and 5b', () => {
  it('R1 applies withholding and leaves only after-tax cash after the direct and 60-day rollovers', () => {
    const yaml = baseReturn + splitRollover(`
      - { kind: direct, account: plan, amount: 70000 }
      - { kind: sixtyDay, account: traditionalIra, amount: 12000 }
      - { account: cash, amount: 18000 }`, 'federalWithholding: 2000');
    const graph = graphFor(yaml);
    const unwithheld = graphFor(yaml.replace('federalWithholding: 2000', 'federalWithholding: 0'));
    const basePayments = readFact(unwithheld, '/totalPayments');
    expect(basePayments.complete).toBe(true);
    if (!basePayments.complete) throw new Error('Expected complete payments without rollover withholding');
    const [item] = concretePaths(graph, '/retirementDistributions/*')!;
    expectFacts(graph, {
      '/pensionsAndAnnuities': 100000,
      '/taxablePensionsAndAnnuities': 0,
      '/taxablePensionsAndAnnuitiesDisplay': 0,
      '/form1099Withholding': 2000,
      '/totalPayments': Number(basePayments.value) + 2000,
      [`${item}/traditionalIraAfterTax`]: 2000,
      [`${item}/pretaxToDirectTraditional`]: 70000,
      [`${item}/pretaxToSixtyDayTraditional`]: 10000,
      [`${item}/pretaxCash`]: 0,
    });
    expect(readFact(graph, '/taxablePensionsAndAnnuitiesLiteralCode')).toEqual({ complete: true, value: 'ROLLOVER' });
    expect(basisWarningFor(yaml)).toEqual([
      expect.stringContaining('after-tax amount rolled to a traditional IRA creates IRA basis — track it for Form 8606 in later years ($2000.00)'),
    ]);
    expect(evaluateKnockouts(graph).fired.filter(({ category }) => category === 'tax-scope')).toEqual([]);
  });

  it.each([
    ['R2', 80000, 0],
    ['R3', 70000, 10000],
  ])('%s fills the direct traditional destination before Roth regardless of input order', (_, traditional, taxable) => {
    const graph = graphFor(baseReturn + splitRollover(`
      - { kind: direct, account: rothIra, amount: ${100000 - traditional} }
      - { kind: direct, account: traditionalIra, amount: ${traditional} }`));
    expectFacts(graph, {
      '/pensionsAndAnnuities': 100000,
      '/taxablePensionsAndAnnuities': taxable,
      '/agi': 400000 + taxable,
    });
  });

  it('R4 treats box 2a as taxable on an in-plan Roth rollover', () => {
    const graph = graphFor(baseReturn + `
retirementDistributions:
  - payer: Example 401k Plan
    gross: 20000
    taxableAmount: 500
    afterTaxBasis: 19500
    code: G
    date: 2026-03-01
    destinations:
      - { kind: direct, account: plan, roth: true, amount: 20000 }
`);
    expectFacts(graph, { '/pensionsAndAnnuities': 20000, '/taxablePensionsAndAnnuities': 500 });
  });

  const cashRollover = splitRollover(`
      - { kind: direct, account: traditionalIra, amount: 70000 }
      - { account: cash, amount: 30000 }`, 'federalWithholding: 2000').replace('code: G', 'code: 7');
  const olderFiler = baseReturn.replace('1990-01-01', '1962-01-02');

  it('R5 rejects pretax cash with code 7 before age 59½', () => {
    expect(() => graphFor(baseReturn + cashRollover)).toThrow(/Form 5329 Part I/);
  });

  it.each([baseReturn, olderFiler])('rejects pretax cash with code 1 regardless of age (%#)', (filer) => {
    expect(() => graphFor(filer + cashRollover.replace('code: 7', 'code: 1'))).toThrow(/Form 5329 Part I/);
  });

  it('taxes $10,000 of code 7 pretax cash for the 64-year-old filer', () => {
    expectFacts(graphFor(olderFiler + cashRollover), {
      '/pensionsAndAnnuities': 100000,
      '/taxablePensionsAndAnnuities': 10000,
      '/form1099Withholding': 2000,
    });
  });

  it('uses the distribution date for the exact 59½ threshold', () => {
    const filer = baseReturn.replace('1990-01-01', '1966-09-01');
    expect(() => graphFor(filer + cashRollover.replace('2026-03-01', '2026-02-28'))).toThrow(/Form 5329 Part I/);
    expectFacts(graphFor(filer + cashRollover), { '/taxablePensionsAndAnnuities': 10000 });
  });

  it('rejects a distribution outside the return year', () => {
    const yaml = splitRollover('      - { kind: direct, account: plan, amount: 100000 }');
    expect(() => graphFor(baseReturn + yaml.replace('2026-03-01', '2025-03-01')))
      .toThrow(/retirementDistributions\[0\]\.date must be in TY2026/);
  });

  it('requires a calendar date and rejects an age field', () => {
    expect(() => parseReturn(olderFiler + cashRollover.replace('    date: 2026-03-01\n', '')))
      .toThrow(/date must be a date/);
    expect(() => parseReturn(olderFiler + cashRollover.replace('date: 2026-03-01', 'age: 64')))
      .toThrow(/Unknown field 'retirementDistributions\[0\]\.age'/);
  });

  it('requires federal withholding whenever any part is paid out, listed or not', () => {
    const yaml = olderFiler + cashRollover.replace('    federalWithholding: 2000\n', '');
    const required = /federalWithholding .* is required when any part is paid in cash or rolled over within 60 days/;
    expect(() => graphFor(yaml)).toThrow(required);
    expect(() => graphFor(yaml.replace('      - { account: cash, amount: 30000 }', ''))).toThrow(required);
  });

  it('requires federal withholding when only after-tax cash is left unlisted', () => {
    const yaml = baseReturn + splitRollover('      - { kind: direct, account: traditionalIra, amount: 80000 }');
    expect(() => graphFor(yaml)).toThrow(/federalWithholding .* is required when any part is paid in cash/);
    expectFacts(graphFor(yaml.replace('    date: 2026-03-01\n', '    date: 2026-03-01\n    federalWithholding: 2000\n')),
      { totalPayments: '93800.00' });
  });

  it.each([
    [`      - { kind: direct, account: traditionalIra, amount: 72000 }`, 9000],
    [`      - { kind: direct, account: traditionalIra, amount: 100000 }`, 5000],
  ])('rejects inconsistent box 2a for %s', (destinations, box2a) => {
    const yaml = olderFiler + splitRollover(destinations, `taxableAmount: ${box2a}\n    federalWithholding: 1600`);
    expect(() => graphFor(yaml)).toThrow(/plan allocated pretax differently than traditional-first; not supported/);
  });

  it('Notice Example 2 puts $2,000 of direct after-tax rollover in the traditional IRA', () => {
    // Example 2 permits the participant to choose this allocation before the direct rollovers.
    const yaml = baseReturn + splitRollover(`
      - { kind: direct, account: traditionalIra, amount: 32000 }
      - { kind: direct, account: plan, amount: 50000 }
      - { account: cash, amount: 18000 }`, 'taxableAmount: 0\n    federalWithholding: 0');
    const graph = graphFor(yaml);
    const [item] = concretePaths(graph, '/retirementDistributions/*')!;
    expectFacts(graph, { '/taxablePensionsAndAnnuities': 0, [`${item}/traditionalIraAfterTax`]: 2000 });
    expect(basisWarningFor(yaml)).toEqual([expect.stringContaining('track it for Form 8606 in later years ($2000.00)')]);
  });

  it('permits after-tax rollovers to an employer plan only when direct', () => {
    const yaml = splitRollover('      - { kind: direct, account: plan, amount: 100000 }');
    expectFacts(graphFor(baseReturn + yaml), { '/taxablePensionsAndAnnuities': 0 });
    const indirect = yaml.replace('kind: direct', 'kind: sixtyDay')
      .replace('code: G', 'code: 7\n    federalWithholding: 0');
    expect(() => graphFor(baseReturn + indirect)).toThrow(/60-day rollover of after-tax amounts into an employer plan/);
  });

  it('rejects kind on cash', () => {
    expect(() => parseReturn(olderFiler + cashRollover.replace('account: cash', 'account: cash, kind: sixtyDay')))
      .toThrow(/kind is only allowed for rollovers/);
  });

  it('rejects destinations above gross and pretax plus basis that disagrees with gross', () => {
    const rollover = splitRollover('      - { kind: direct, account: plan, amount: 100000 }');
    expect(() => parseReturn(baseReturn + rollover.replace('amount: 100000', 'amount: 100001')))
      .toThrow(/destinations must reconcile with the gross distribution/);
    expect(() => parseReturn(baseReturn + rollover.replace('afterTaxBasis: 20000', 'afterTaxBasis: 20000\n    pretax: 81000')))
      .toThrow(/pretax and afterTaxBasis must reconcile with gross/);
  });

  it('requires box 4 for a fully replaced 60-day rollover and credits it on line 25b', () => {
    const yaml = baseReturn + splitRollover('      - { kind: sixtyDay, account: traditionalIra, amount: 100000 }')
      .replace('code: G', 'code: 7');
    expect(() => graphFor(yaml)).toThrow(/federalWithholding .* is required when any part is paid in cash or rolled over within 60 days/);
    expectFacts(yaml.replace('code: 7', 'code: 7\n    federalWithholding: 2000'), {
      taxablePensionsAndAnnuities: 0,
      form1099Withholding: 2000,
    });
  });

  it('taxes pretax amounts reaching a 60-day Roth rollover and sets line 5c', () => {
    const yaml = splitRollover('      - { kind: sixtyDay, account: rothIra, amount: 100000 }', 'taxableAmount: 80000\n    federalWithholding: 0');
    const graph = graphFor(baseReturn + yaml.replace('code: G', 'code: 7'));
    const [item] = concretePaths(graph, '/retirementDistributions/*')!;
    expectFacts(graph, { '/taxablePensionsAndAnnuities': 80000, [`${item}/pretaxToSixtyDayRoth`]: 80000 });
    expect(readFact(graph, '/taxablePensionsAndAnnuitiesLiteralCode')).toEqual({ complete: true, value: 'ROLLOVER' });
  });

  it('assigns pretax to direct Roth before any 60-day rollover', () => {
    const graph = graphFor(baseReturn + splitRollover(`
      - { kind: sixtyDay, account: rothIra, amount: 15000 }
      - { kind: sixtyDay, account: traditionalIra, amount: 75000 }
      - { kind: direct, account: rothIra, amount: 10000 }`, 'federalWithholding: 0').replace('afterTaxBasis: 20000', 'pretax: 80000'));
    expectFacts(graph, { '/taxablePensionsAndAnnuities': 10000 });
  });

  it.each([
    ['iraSepSimple: true', /IRA distributions/],
    ['iraBasis: 100', /Unknown field/],
    ['designatedRoth: true', /Unknown field/],
  ])('rejects unsupported retirement input %s', (field, error) => {
    const yaml = splitRollover('      - { kind: direct, account: traditionalIra, amount: 100000 }');
    expect(() => parseReturn(baseReturn + yaml.replace('code: G', `code: G\n    ${field}`))).toThrow(error);
  });

  it.each(['H', 'B', 'GB'])('rejects designated Roth distribution code %s', (code) => {
    const yaml = splitRollover('      - { kind: direct, account: traditionalIra, amount: 100000 }');
    expect(() => parseReturn(baseReturn + yaml.replace('code: G', `code: ${code}`))).toThrow(/code must be G, 1, or 7/);
  });
});

describe('529 distributions and Form 5329 Part II', () => {
  it.each([
    ['Q1', 10000, 4000, 0, 0],
    ['Q2', 5000, 4000, 2000, 200],
    ['Q3', 5000, 0, 0, 0],
    ['expenses above gross', 11000, 4000, 0, 0],
  ])('%s flows through Schedule 1, Form 5329, and Schedule 2', (_, expenses, earnings, taxable, tax) => {
    const graph = graphFor(baseReturn + educationDistribution(expenses, earnings));
    expectFacts(graph, {
      '/schedule1Line8z': taxable,
      '/otherIncome': taxable,
      '/agi': 400000 + taxable,
      '/form5329Line5': taxable,
      '/form5329Line6': 0,
      '/form5329Line7': taxable,
      '/form5329Line8': tax,
      '/schedule2Line5': tax,
      '/schedule2Line8': 0,
      '/schedule2Line21': 1800 + tax,
      '/totalTax': 104934 + taxable * 0.35 + tax,
    });
  });

  it('Q2 taxable 529 earnings are outside net investment income', () => {
    // Proposed §1411 regulations preamble, 77 FR 72612, 72622–23 (Dec. 5, 2012),
    // “Income Inclusion From Tax-Exempt Trusts” excludes §529 distributions for the recipient.
    const graph = graphFor(baseReturn + educationDistribution(5000));
    expectFacts(graph, { '/form8960Line17': 0, '/schedule2Line6': 0, '/schedule2Line21': 1800 + 200 });
  });

  it('applies the same nonqualified fraction to earnings across the beneficiary’s statements', () => {
    const graph = graphFor(baseReturn + educationDistribution(10000, 0) + `  - payer: Another 529
    gross: 10000
    earnings: 5000
    basis: 5000
`);
    const [first, second] = concretePaths(graph, '/form1099Qs/*')!;
    expectFacts(graph, {
      '/form1099QTaxableEarnings': 2500,
      '/schedule1Line8z': 2500,
      [`${first}/taxableEarnings`]: 0,
      [`${second}/taxableEarnings`]: 2500,
    });
  });

  it('requires the top-level adjusted expenses and rejects per-statement expenses', () => {
    const yaml = baseReturn + educationDistribution(5000).replace('qualifiedEducationExpenses: 5000\n', '');
    expect(() => parseReturn(yaml)).toThrow(/qualifiedEducationExpenses must be/);
    expect(() => parseReturn(yaml + '    qualifiedExpenses: 5000\n')).toThrow(/Unknown field .*qualifiedExpenses/);
  });

  it('uses 2024 Schedule 2 line 8 with the same Part II calculation', () => {
    const graph = graphFor(baseReturn.replace('taxYear: 2026', 'taxYear: 2024') + educationDistribution(5000),
      loadDictionary({ taxYear: 2024 }));
    expectFacts(graph, { '/form5329Line8': 200, '/schedule2Line5': 0, '/schedule2Line8': 200 });
  });

  it('rounds aggregate taxable earnings directly to whole dollars', () => {
    expectFacts(baseReturn + educationDistribution(5000.01, 4989), {
      schedule1Line8z: 2494,
      form5329Line5: 2494,
      form5329Line7: 2494,
      form5329Line8: 249,
      schedule2Line5: 249,
    });
  });

  it('keeps cents across distributions until reporting the Schedule 1 line', () => {
    const distribution = `
  - payer: Example 529
    gross: 4
    earnings: 1
    basis: 3`;
    const graph = graphFor(baseReturn + `\nqualifiedEducationExpenses: 6\nform1099Qs:${distribution}${distribution}\n`);
    expectFacts(graph, { '/form1099QTaxableEarnings': 0.50, '/schedule1Line8z': 1 });
  });

  it.each(['exception', 'rollover'])('rejects a 529 %s', (field) => {
    expect(() => parseReturn(baseReturn + educationDistribution(5000) + `    ${field}: true\n`))
      .toThrow(/529 exceptions and rollovers/);
  });

  it('includes taxable 529 earnings in the existing Form 8615 scope check', () => {
    const youngFiler = baseReturn.replace(/dateOfBirth: .*/, 'dateOfBirth: 2004-01-01');
    expect(() => graphFor(youngFiler + educationDistribution(0))).toThrow(/Form 8615/);
  });

  it('defaults omitted statements to zero', () => {
    expectFacts(graphFor(baseReturn), {
      '/pensionsAndAnnuities': 0, '/taxablePensionsAndAnnuities': 0,
      '/schedule1Line8z': 0, '/form5329Line8': 0,
    });
  });
});
