import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeAll, expect, expectTypeOf, it } from 'vitest';
import { runCli } from '../src/cli.js';
import { loadDictionary } from '../src/dictionary.js';
import type { FactDictionary } from '../src/dictionary.js';
import { buildGraph, evaluateKnockouts, readFact } from '../src/graph.js';
import { parseReturn } from '../src/input/schema.js';
import type { ReturnInput } from '../src/input/schema.js';
import { toPersister } from '../src/input/toPersister.js';

const fixture = readFileSync(new URL('../fixtures/synthetic/single-w2-60k-ty2026.yaml', import.meta.url), 'utf8');
const bondDividends = (amount: number, otherBoxes = '') =>
  `form1099Divs: [{ payer: Example Fund, exemptInterestDividends: ${amount}, privateActivityBondInterestDividends: ${amount}${otherBoxes} }]\n`;

let dictionary: FactDictionary;
beforeAll(() => {
  dictionary = loadDictionary({ taxYear: 2026 });
});

function returnWithWages(wages: number, statements = '') {
  return fixture.replace('wages: 60000', `wages: ${wages}`) + statements;
}

function expectAmounts(graph: ReturnType<typeof buildGraph>, amounts: Record<string, number>) {
  for (const [path, value] of Object.entries(amounts)) {
    expect(readFact(graph, `/${path}`), path).toEqual({ complete: true, value: value.toFixed(2) });
  }
}

it.each([
  {
    name: 'A0: SALT add-back and the 28% rate',
    yaml: returnWithWages(400_000, '    stateWithholding: 60000\n'),
    lines: { '1a': 40_400, '1b': 359_600, '2a': 40_400, 4: 400_000, 5: 90_100, 6: 309_900, 7: 81_882, 10: 94_629, 11: 0 },
    total: 94_629,
  },
  {
    name: 'A1: private activity bond interest creates AMT',
    yaml: returnWithWages(150_000, bondDividends(50_000)),
    lines: { '1b': 133_900, '2a': 16_100, '2g': 50_000, 4: 200_000, 5: 90_100, 6: 109_900, 7: 28_574, 9: 28_574, 10: 24_734, 11: 3_840 },
    total: 28_574,
  },
  {
    name: 'A2: exemption is fully phased out',
    yaml: returnWithWages(700_000, '    stateWithholding: 60000\n'),
    lines: { '2a': 16_100, 4: 700_000, 5: 0, 6: 700_000, 7: 191_110, 10: 209_000, 11: 0 },
    total: 209_000,
  },
  {
    name: 'A3: Part III preserves the preferential rate on qualified dividends',
    yaml: returnWithWages(150_000, bondDividends(60_000, ', ordinaryDividends: 20000, qualifiedDividends: 20000')),
    lines: {
      4: 230_000, 5: 90_100, 6: 139_900, 7: 34_174, 10: 27_734, 11: 6_440,
      12: 139_900, 13: 20_000, 14: 0, 15: 20_000, 16: 20_000, 17: 119_900, 18: 31_174,
      19: 49_450, 20: 133_900, 21: 0, 22: 20_000, 23: 0, 24: 20_000, 25: 545_500,
      26: 0, 27: 133_900, 28: 133_900, 29: 411_600, 30: 20_000, 31: 3_000, 32: 20_000,
      33: 0, 34: 0, 35: 139_900, 36: 0, 37: 0, 38: 34_174, 39: 36_374, 40: 34_174,
    },
    total: 34_174,
  },
])('$name', ({ yaml, lines, total }) => {
  const graph = buildGraph(dictionary, toPersister(parseReturn(yaml)));
  expectAmounts(graph, Object.fromEntries(Object.entries(lines).map(([line, value]) => [`form6251Line${line}`, value])));
  expectAmounts(graph, { schedule2Line2: lines[11], totalAdditionalTaxesOwed: lines[11], totalTax: total });
  expect(readFact(graph, '/requiresSchedule2')).toEqual({ complete: true, value: String(lines[11] > 0) });
});

it('keeps filingStatus single-only while form6251.xml line 4 omits the MFS add-back', () => {
  expectTypeOf<ReturnInput['filingStatus']>().toEqualTypeOf<'single'>();
  expect(() => parseReturn(fixture.replace('filingStatus: single', 'filingStatus: marriedFilingSeparately')))
    .toThrow('filingStatus must be single');
});

it('adds back Schedule A taxes for a TY2026 itemizer who owes AMT', () => {
  const yaml = returnWithWages(300_000, '    stateWithholding: 30000\n' + bondDividends(80_000));
  const graph = buildGraph(dictionary, toPersister(parseReturn(yaml)));
  expectAmounts(graph, { form6251Line2a: 30_000, form6251Line7: 76_282, form6251Line11: 13_013 });
});

it('uses TY2024 rates and thresholds in Part III', () => {
  const yaml = returnWithWages(150_000, bondDividends(60_000, ', ordinaryDividends: 20000, qualifiedDividends: 20000'))
    .replace('taxYear: 2026', 'taxYear: 2024');
  const graph = buildGraph(loadDictionary({ taxYear: 2024 }), toPersister(parseReturn(yaml)));
  expectAmounts(graph, { form6251Line11: 6_779 });
});

const itemizingProbe = returnWithWages(150_000,
  '    stateWithholding: 5000\nmortgages: [{ interest: 10000, outstandingPrincipal: 300000, originationDate: 2020-01-01 }]\n' +
  bondDividends(50_000));
const electionWarning = 'Warning: AMT is due; electing to itemize (electToItemize: true) may lower total tax — compare both';
const itemizedCutWarning = 'Warning: unconfirmed behavior (T12): AMT reverses the 5.4% itemized cut (§56(b)(1)(F)) on Form 6251 line 3; revisit when the final 2026 Form 6251 instructions are published';

function highWageReturn(statements = '') {
  return returnWithWages(800_000, '    stateWithholding: 30000\nrealEstateTaxes: 20000\n' + statements)
    .replace('socialSecurityWages: 60000', 'socialSecurityWages: 184500')
    .replace('medicareWages: 60000', 'medicareWages: 800000')
    .replace('medicareWithheld: 870', 'medicareWithheld: 11600');
}

const itemizedCutProbe = highWageReturn(
  'charitableCash: [{ organization: Example Charity, amount: 20000, type: public }]\n' + bondDividends(300_000),
);

function run(command: string, yaml: string, ...facts: string[]) {
  const directory = mkdtempSync(join(tmpdir(), 'engine-amt-'));
  try {
    const path = join(directory, 'return.yaml');
    writeFileSync(path, yaml);
    const stdout: string[] = [];
    const stderr: string[] = [];
    runCli([command, path, ...facts], (line) => stdout.push(line), (line) => stderr.push(line));
    return { stdout, stderr };
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

it.each([
  {
    name: 'compares deductions when the election is absent',
    yaml: itemizingProbe,
    outputs: {
      wantsStandardDeduction: 'true', form6251Line3: '0.00', form6251Line11: '3840.00', totalTax: '28574.00',
    },
    warnings: [electionWarning],
  },
  {
    name: 'forces itemizing when elected',
    yaml: itemizingProbe + 'electToItemize: true\n',
    outputs: {
      wantsStandardDeduction: 'false', nonItemizerCharitableDeduction: '0.00', taxableIncome: '135000.00',
      tentativeTaxFromTaxableIncome: '24998.00', form6251Line4: '190000.00', form6251Line7: '25974.00',
      form6251Line11: '976.00', totalTax: '25974.00',
    },
    warnings: [],
  },
  {
    name: 'T12 reverses the itemized deduction reduction for AMT',
    yaml: itemizedCutProbe,
    outputs: {
      scheduleAItemizedWorksheetLine8: '1404.00', form6251Line3: '-1404.00', form6251Line4: '1084000.00',
      form6251Line7: '298630.00', form6251Line11: '55773.00', totalTax: '304030.00',
    },
    warnings: [itemizedCutWarning],
  },
  {
    name: 'T12 leaves line 3 zero for a high-AGI standard-deduction return',
    yaml: highWageReturn(),
    outputs: {
      scheduleALine7: '10000.00', standardDeduction: '16100.00',
      wantsStandardDeduction: 'true', form6251Line3: '0.00',
    },
    warnings: [],
  },
  {
    name: 'T12 leaves line 3 zero for a TY2024 itemizer',
    yaml: returnWithWages(60_000, '    stateWithholding: 5000\nrealEstateTaxes: 5000\n' +
      'mortgages: [{ interest: 10000, outstandingPrincipal: 300000, originationDate: 2020-01-01 }]\n')
      .replace('taxYear: 2026', 'taxYear: 2024'),
    outputs: { wantsStandardDeduction: 'false', form6251Line3: '0.00' },
    warnings: [],
  },
  {
    name: 'completes total tax with AMT when the Saver’s Credit is zero',
    yaml: returnWithWages(5_000, bondDividends(100_000)),
    outputs: { form6251Line11: '3874.00', totalTax: '3874.00' },
    warnings: [],
  },
])('eval $name', ({ yaml, outputs, warnings }) => {
  const facts = Object.entries(outputs).map(([fact, value]) => [`/${fact}`, value]);
  const { stdout, stderr } = run('eval', yaml, ...facts.map(([fact]) => fact));
  expect(stdout).toEqual(facts.map(([fact, value]) => `${fact}\t${value}`));
  expect(stderr.filter((line) => line === electionWarning || line.includes('unconfirmed behavior (T12)') ||
    line.startsWith('Warning: /totalTax is incomplete')))
    .toEqual(warnings);
});

it('T12 warns when exporting the itemizer’s carryover file', () => {
  expect(run('carryover', itemizedCutProbe).stderr).toContain(itemizedCutWarning);
});

it.each([
  ['single-w2-400k-ty2026.yaml', 104_934],
  ['single-w2-400k.yaml', 107_065],
  ['single-w2-60k-ty2026.yaml', 5_023],
  ['single-w2-60k.yaml', 5_219],
])('preserves total tax with zero AMT for %s', (file, totalTax) => {
  const input = parseReturn(readFileSync(new URL(`../fixtures/synthetic/${file}`, import.meta.url), 'utf8'));
  const graph = buildGraph(loadDictionary({ taxYear: input.taxYear }), toPersister(input));
  expectAmounts(graph, { form6251Line11: 0, totalTax });
});

it('adds both private activity bond boxes with cents and rounds only their combined total', () => {
  const yaml = fixture + 'form1099Ints: [{ payer: Example Bank, taxExemptInterest: 150, privateActivityBondInterest: 100.25 }]\n' +
    bondDividends(100.25);
  const graph = buildGraph(dictionary, toPersister(parseReturn(yaml)));
  expectAmounts(graph, { taxExemptInterest: 250, form6251Line2g: 201 });
  expect(evaluateKnockouts(graph).fired.filter(({ category }) => category === 'tax-scope')).toEqual([]);
});

it.each([
  ['form1099Ints', 'taxExemptInterest: 5, privateActivityBondInterest: 5.01', 'box 9 must not exceed box 8'],
  ['form1099Divs', 'exemptInterestDividends: 5, privateActivityBondInterestDividends: 5.01', 'box 13 must not exceed box 12'],
])('validates the private activity bond amount on each %s statement', (collection, boxes, error) => {
  expect(() => parseReturn(fixture + `${collection}: [{ payer: Example Fund, ${boxes} }]\n`)).toThrow(error);
});

it('uses zero for box 13 in older persisted dividend statements', () => {
  const facts = toPersister(parseReturn(fixture + bondDividends(100)));
  const box13 = Object.keys(facts).find((path) => path.endsWith('/writablePrivateActivityBondInterestDividends'))!;
  expect(facts[box13]).toMatchObject({ item: '100.00' });
  delete facts[box13];
  expectAmounts(buildGraph(dictionary, facts), { taxExemptInterest: 100, form6251Line2g: 0 });
});

it('accounts for the elected foreign tax credit on both sides of the AMT comparison', () => {
  const graph = buildGraph(dictionary, toPersister(parseReturn(
    returnWithWages(150_000, bondDividends(50_000, ', foreignTaxPaid: 250')),
  )));
  expectAmounts(graph, {
    sched3Line1: 250, form6251Line7: 28_574, form6251Line8: 250, form6251Line9: 28_324,
    form6251Line10: 24_484, form6251Line11: 3_840, totalTax: 28_324,
  });
});

it('uses the Schedule D Tax Worksheet amounts for qualified dividends and special-rate gains', () => {
  const graph = buildGraph(dictionary, toPersister(parseReturn(returnWithWages(150_000,
    bondDividends(60_000, ', ordinaryDividends: 20000, qualifiedDividends: 20000, capitalGainDistributions: 30000, ' +
      'unrecapturedSection1250Gain: 10000, collectiblesGain: 5000'),
  ))));
  expectAmounts(graph, {
    form6251Line12: 169_900, form6251Line13: 35_000, form6251Line14: 10_000, form6251Line15: 45_000,
    form6251Line17: 124_900, form6251Line18: 32_474, form6251Line20: 148_900, form6251Line27: 148_900,
    form6251Line31: 5_250, form6251Line37: 2_500, form6251Line40: 40_224,
  });
});

it('preserves the section 1250 rate when only AMT has taxable income', () => {
  const graph = buildGraph(dictionary, toPersister(parseReturn(returnWithWages(5_000,
    bondDividends(100_000, ', capitalGainDistributions: 10000, unrecapturedSection1250Gain: 10000'),
  ))));
  expectAmounts(graph, {
    taxableIncome: 0, form6251Line12: 24_900, form6251Line13: 0, form6251Line14: 10_000,
    form6251Line15: 10_000, form6251Line18: 3_874, form6251Line20: 0, form6251Line27: 0,
    form6251Line37: 2_500, form6251Line11: 6_374, schedule2Line2: 6_374,
  });
});

it('adds the surtaxes after computing AMT', () => {
  const yaml = returnWithWages(230_000, bondDividends(125_000, ', ordinaryDividends: 10000'))
    .replace('medicareWages: 60000', 'medicareWages: 230000')
    .replace('medicareWithheld: 870', 'medicareWithheld: 3605');
  const graph = buildGraph(dictionary, toPersister(parseReturn(yaml)));
  expectAmounts(graph, {
    form6251Line7: 72_082, form6251Line10: 48_104, form6251Line11: 23_978,
    form8959Line12: 270, form8960Line17: 380, totalTax: 72_732,
  });
});

it.each([
  [2024, 75_538],
  [2026, 15_100],
] as const)('uses the TY%s exemption phaseout rate', (year, exemption) => {
  const input = parseReturn(returnWithWages(650_000).replace('taxYear: 2026', `taxYear: ${year}`));
  expectAmounts(buildGraph(loadDictionary({ taxYear: year }), toPersister(input)), {
    form6251Line4: 650_000, form6251Line5: exemption,
  });
});
