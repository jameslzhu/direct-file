import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it } from 'vitest';
import { runCli } from '../src/cli.js';
import { loadDictionary } from '../src/dictionary.js';
import type { FactDictionary } from '../src/dictionary.js';
import { buildGraph, readFact } from '../src/graph.js';
import type { FactGraph } from '../src/graph.js';
import { parseReturn } from '../src/input/schema.js';
import { toPersister } from '../src/input/toPersister.js';

const highIncomeFixture = new URL('../fixtures/synthetic/single-w2-400k-ty2026.yaml', import.meta.url);
const returnHeader = readFileSync(highIncomeFixture, 'utf8').split('w2s:')[0];
const retiredKnockouts = [
  '/knockoutMedicareWages',
  '/hasInterestIncomeAndAgiAboveThresholdForMfs',
  '/hasInterestIncomeAndAgiAboveThresholdForMfjOrQss',
  '/hasInterestIncomeAndAgiAboveThresholdForSingleOrHoh',
];

let dictionary: FactDictionary;

beforeAll(() => {
  dictionary = loadDictionary({ taxYear: 2026 });
});

function returnWithW2s(wages: number[], withheld: number[]) {
  return returnHeader + 'w2s:\n' + wages.map((amount, index) => `
  - employer: Example Employer ${index + 1}
    wages: ${amount}
    federalWithholding: 0
    socialSecurityWages: ${Math.min(amount, 184_500 / wages.length)}
    medicareWages: ${amount}
    medicareWithheld: ${withheld[index]}
`).join('');
}

function graphFor(yaml: string) {
  return buildGraph(dictionary, toPersister(parseReturn(yaml)));
}

function expectLines(graph: FactGraph, lines: Record<string, number>) {
  for (const [name, amount] of Object.entries(lines)) {
    const path = '/' + name;
    expect(readFact(graph, path), path).toEqual({ complete: true, value: amount.toFixed(2) });
  }
}

describe('Form 8959', () => {
  it('adds the Medicare surtax to tax and the extra withholding to payments', () => {
    const yaml = readFileSync(highIncomeFixture, 'utf8');
    const graph = graphFor(yaml);
    expectLines(graph, {
      form8959Line6: 200_000, form8959Line7: 1_800, schedule2Line17b: 1_800,
      form8959Line21: 5_800, form8959Line22: 1_800, form8959Line24: 1_800,
      tentativeTaxFromTaxableIncome: 103_134, totalTax: 104_934,
      otherFormWithholding: 1_800, totalPayments: 91_800,
    });
    expectLines(graphFor(yaml.replace('medicareWithheld: 7600', 'medicareWithheld: 5800')), {
      totalTax: 104_934, otherFormWithholding: 0, totalPayments: 90_000,
    });
  });

  it('combines W-2s to compute tax even when neither employer withheld extra', () => {
    const graph = graphFor(returnWithW2s([150_000, 150_000], [2_175, 2_175]));
    expectLines(graph, {
      form8959Line4: 300_000, form8959Line7: 900, form8959Line19: 4_350,
      form8959Line21: 4_350, form8959Line22: 0, otherFormWithholding: 0,
    });
  });

  it('combines W-2s when both employers withheld Additional Medicare Tax', () => {
    const graph = graphFor(returnWithW2s([250_000, 250_000], [4_075, 4_075]));
    expectLines(graph, { form8959Line7: 2_700, form8959Line24: 900 });
  });

  it.each([
    [201_055, 201_055, 1_055, 9],
    [200_055, 200_055, 55, 0],
    [200_055.50, 200_056, 56, 1],
    [200_500, 200_500, 500, 5],
  ])('rounds Additional Medicare Tax with Box 5 of %s', (wages, line1, line6, line7) => {
    expectLines(graphFor(returnWithW2s([wages], [3_000])), {
      form8959Line1: line1, form8959Line6: line6, form8959Line7: line7,
    });
  });

  it.each([
    [200_310, 2_904], // Exact tax is $2,904.495.
    [201_000, 2_915], // Exact tax is $2,914.50.
  ])('rounds regular Medicare tax with Box 5 of %s', (wages, line21) => {
    expectLines(graphFor(returnWithW2s([wages], [3_000])), { form8959Line21: line21 });
  });

  it('reconciles withholding using whole-dollar wages, withholding and regular Medicare tax', () => {
    const graph = graphFor(returnWithW2s([200_010], [2_900.64]));
    // Box 6 rounds to $2,901 and $200,010 × 1.45% = $2,900.145 rounds to $2,900.
    // Line 22 is $2,901 − $2,900 = $1, carried to line 24.
    expectLines(graph, {
      form8959Line19: 2_901, form8959Line20: 200_010, form8959Line21: 2_900,
      form8959Line22: 1, form8959Line24: 1,
    });
  });

  it('keeps cents in both W-2 sums until each total is rounded', () => {
    const graph = graphFor(returnWithW2s([100_027.25, 100_028.25], [1_450.25, 1_450.25]));
    expectLines(graph, { form8959Line1: 200_056, form8959Line19: 2_901 });
  });

  it('floors additional withholding at zero', () => {
    const graph = graphFor(returnWithW2s([400_000], [5_000]));
    expectLines(graph, { form8959Line7: 1_800, form8959Line22: 0, otherFormWithholding: 0 });
  });

  it('requires valid Box 6 when Box 5 is positive', () => {
    const yaml = returnWithW2s([60_000], [870.25]);
    for (const invalid of ['', '    medicareWithheld: "870.25"', '    medicareWithheld: 870.251']) {
      expect(() => parseReturn(yaml.replace('    medicareWithheld: 870.25', invalid)))
        .toThrow('w2s[0].medicareWithheld');
    }
    expectLines(graphFor(yaml), { form8959Line19: 870 });
    const noMedicareWages = yaml.replace('medicareWages: 60000', 'medicareWages: 0')
      .replace('    medicareWithheld: 870.25\n', '');
    expectLines(graphFor(noMedicareWages), { form8959Line19: 0 });
  });

  it('emits no tax-scope knockout warning for the high-income fixture', () => {
    const diagnostics: string[] = [];
    runCli(['eval', fileURLToPath(highIncomeFixture), '/totalTax'], () => {}, (line) => diagnostics.push(line));
    expect(diagnostics.filter((line) => line.startsWith('Warning: DF tax-scope'))).toEqual([]);
  });
});

describe('Form 8960', () => {
  const lot = 'description: Example Fund, dateAcquired: 2023-01-01, dateSold: 2026-10-01, term: long, basisReportedToIrs: true';

  const interestReturn = returnWithW2s([300_000], [5_250]) +
    'form1099Ints: [{ payer: Example Bank, interest: 50000 }]\n';
  const itemizedReturn = interestReturn.replace('    medicareWithheld: 5250', '    medicareWithheld: 5250\n    stateWithholding: 30000') +
    'realEstateTaxes: 20000\n';
  const cashGift = 'charitableCash: [{ organization: Example Charity, type: public, amount: 50000 }]\n';

  it('N1: allocates the capped state income tax deduction to investment income', () => {
    const graph = graphFor(itemizedReturn);
    expectLines(graph, {
      scheduleALine5d: 50_000, scheduleALine5e: 40_400, form8960StateIncomeTaxDeducted: 24_240,
      form8960Line9bComputed: 3_463, form8960Line9b: 3_463, form8960Line12: 46_537, form8960Line17: 1_768,
    });
    expect(readFact(graph, '/form8960Line9bMethod')).toEqual({ complete: true, value: 'ratio' });
  });

  it('N2: applies an override and exposes the ratio amount for comparison', () => {
    const graph = graphFor(itemizedReturn + 'form8960Line9bOverride: 2000\n');
    expectLines(graph, { form8960Line9bComputed: 3_463, form8960Line9b: 2_000, form8960Line17: 1_824 });
    expect(readFact(graph, '/form8960Line9bMethod')).toEqual({ complete: true, value: 'override' });
  });

  it('N3: computes zero on the standard deduction path', () => {
    const graph = graphFor(interestReturn.replace('    medicareWithheld: 5250', '    medicareWithheld: 5250\n    stateWithholding: 10000'));
    expectLines(graph, { form8960Line9bComputed: 0, form8960Line9b: 0 });
    expect(readFact(graph, '/form8960Line9bMethod')).toEqual({ complete: true, value: 'none' });
  });

  it('caps line 9b at deductible state income tax when net investment income exceeds AGI', () => {
    const yaml = returnWithW2s([1_000], [14.50]) + '    stateWithholding: 30000\n' +
      'form1099Ints: [{ payer: Example Bank, interest: 300000 }]\nrealEstateTaxes: 20000\n' +
      'hsa: { coverage: selfOnly, monthsCovered: 12, personalContributions: 4400 }\n';
    expectLines(graphFor(yaml), {
      agi: 296_600, form8960Line8: 300_000, form8960StateIncomeTaxDeducted: 24_240,
      form8960Line9bComputed: 24_240, form8960Line9b: 24_240,
    });
  });

  it('rejects a positive line 9b override on the standard deduction path', () => {
    expect(() => parseReturn(interestReturn + 'form8960Line9bOverride: 0.01\n'))
      .toThrow('line 9b requires itemizing');
    expectLines(graphFor(interestReturn + 'form8960Line9bOverride: 0\n'), { form8960Line9b: 0 });
  });

  it('applies section 68 to the ratio and reports the effect with or without an override', () => {
    const yaml = returnWithW2s([700_000], [10_150]) + '    stateWithholding: 30000\n' +
      'form1099Ints: [{ payer: Example Bank, interest: 50000 }]\nrealEstateTaxes: 20000\n' + cashGift;
    // Lines 1–3: 696,788 + 56,250 = 753,038, then 640,600 and 112,438.
    // Lines 4–6: 6,000 × 50,000 ÷ 750,000 = 400, then 0 and 400.
    // Lines 7–9: 56,250, min(112,438, 56,250) = 56,250, then 56,250 × 5.4% = 3,037.50.
    // Lines 10–12: 400 ÷ 56,250 = 0.007111…, then 21.60 and 378.40, which rounds to 378.
    expectLines(graphFor(yaml), {
      taxableIncome: 696_788, scheduleAItemizedWorksheetLine1: 56_250, scheduleAItemizedWorksheetLine5: 640_600,
      form8960Section68Excess: 112_438, form8960Section68ReductionProduct: 1_518_750,
      form8960Line9bPreSection68: 400, form8960Line9bComputed: 378, form8960Line9b: 378,
    });

    const directory = mkdtempSync(join(tmpdir(), 'engine-line9b-'));
    try {
      const file = join(directory, 'return.yaml');
      const stderr: string[] = [];
      writeFileSync(file, yaml);
      runCli(['eval', file, '/form8960Line9b'], () => {}, (line) => stderr.push(line));
      expect(stderr).toContain('Form 8960 line 9b: 378.00 (ratio; ratio 378.00; §68 reduced from 400.00)');

      writeFileSync(file, yaml + 'form8960Line9bOverride: 6400\n');
      const output: string[] = [];
      runCli(['eval', file, '/form8960Line9b'], (line) => output.push(line), (line) => stderr.push(line));
      expect(output).toEqual(['/form8960Line9b\t6400.00']);
      expect(stderr).toContain('Form 8960 line 9b: 6400.00 (override; ratio 378.00; §68 reduced from 400.00)');
      expect(stderr).toContain('Warning: Form 8960 line 9b override 6400.00 exceeds the state income tax deducted (6000.00)');
    } finally {
      rmSync(directory, { recursive: true });
    }
  });

  it('rounds the adjusted ratio directly to dollars when section 68 only applies to part of the deductions', () => {
    const yaml = returnWithW2s([610_000], [8_845]) + '    stateWithholding: 30000\n' +
      'form1099Ints: [{ payer: Example Bank, interest: 41191 }]\nrealEstateTaxes: 20000\n' + cashGift;
    // The exact result is about 375.497. Rounding to cents or rounding the pre-limit ratio first gives $376.
    expectLines(graphFor(yaml), {
      scheduleAItemizedWorksheetLine1: 56_744, form8960Section68Excess: 11_163,
      form8960Line9bPreSection68: 380, form8960Line9b: 375,
    });
  });

  it.each([2_999, 3_000])('computes zero line 9b for an itemizer with a $3,000 loss and $%i of interest', (interest) => {
    const yaml = itemizedReturn.replace('interest: 50000', `interest: ${interest}`) +
      `form1099Bs: [{ broker: Example Brokerage, lots: [{ ${lot}, proceeds: 2000, reportedBasis: 10000 }] }]\n`;
    expectLines(graphFor(yaml), {
      form8960Line8: interest - 3_000, form8960StateIncomeTaxDeducted: 24_240,
      form8960Line9bComputed: 0, form8960Line9b: 0,
    });
  });

  it('rounds each allocation directly to whole dollars near the half-dollar boundary', () => {
    // 40,400 × 10,112 ÷ 50,000 = 8,170.496, which rounds to 8,170.
    const capped = itemizedReturn.replace('stateWithholding: 30000', 'stateWithholding: 10112')
      .replace('realEstateTaxes: 20000', 'realEstateTaxes: 39888');
    expectLines(graphFor(capped), { form8960StateIncomeTaxDeducted: 8_170 });

    // 20,000 × 398 ÷ 300,398 = 26.498..., which rounds to 26.
    const allocated = itemizedReturn.replace('stateWithholding: 30000', 'stateWithholding: 20000')
      .replace('interest: 50000', 'interest: 398');
    expectLines(graphFor(allocated), { form8960Line9b: 26 });
  });

  it.each<{ name: string; wages: number; withheld: number; income: string; lines: Record<string, number> }>([
    {
      name: 'the exact rate product is just below a half dollar',
      wages: 210_000, withheld: 3_135,
      income: 'form1099Ints: [{ payer: Example Bank, interest: 92 }]\n',
      lines: { form8960Line16: 92, form8960Line17: 3 },
    },
    {
      name: 'MAGI excess limits a long-term gain',
      wages: 180_000, withheld: 2_610,
      income: `form1099Bs: [{ broker: Example Brokerage, lots: [{ ${lot}, proceeds: 60000, reportedBasis: 10000 }] }]\n`,
      lines: { form8960Line5a: 50_000, form8960Line12: 50_000, form8960Line13: 230_000,
        form8960Line15: 30_000, form8960Line16: 30_000, form8960Line17: 1_140 },
    },
    {
      name: 'taxable interest and ordinary dividends limit the base',
      wages: 250_000, withheld: 4_075,
      income: 'form1099Ints: [{ payer: Example Bank, interest: 3000, treasuryInterest: 1000 }]\n' +
        'form1099Divs: [{ payer: Example Fund, ordinaryDividends: 10000, qualifiedDividends: 10000 }]\n',
      lines: { form8960Line1: 4_000, form8960Line2: 10_000, form8960Line12: 14_000,
        form8960Line13: 264_000, form8960Line15: 64_000, form8960Line16: 14_000, form8960Line17: 532 },
    },
    {
      name: 'capital loss offsets interest up to the deductible amount',
      wages: 250_000, withheld: 4_075,
      income: 'form1099Ints: [{ payer: Example Bank, interest: 10000 }]\n' +
        `form1099Bs: [{ broker: Example Brokerage, lots: [{ ${lot}, proceeds: 2000, reportedBasis: 10000 }] }]\n`,
      lines: { form8960Line5a: -3_000, form8960Line12: 7_000, form8960Line13: 257_000, form8960Line17: 266 },
    },
    {
      name: 'MAGI at the threshold',
      wages: 190_000, withheld: 2_755,
      income: 'form1099Ints: [{ payer: Example Bank, interest: 10000 }]\n',
      lines: { form8960Line13: 200_000, form8960Line15: 0, form8960Line17: 0 },
    },
    {
      name: 'tax-exempt interest above the threshold',
      wages: 220_000, withheld: 3_370,
      income: 'form1099Ints: [{ payer: Example Bank, taxExemptInterest: 50000 }]\n',
      lines: { form8960Line1: 0, form8960Line12: 0, form8960Line13: 220_000, form8960Line17: 0 },
    },
  ])('computes NIIT when $name', ({ wages, withheld, income, lines }) => {
    const graph = graphFor(returnWithW2s([wages], [withheld]) + income);
    expectLines(graph, { ...lines, schedule2Line6: lines.form8960Line17 });
    for (const path of retiredKnockouts) {
      expect(readFact(graph, path), path).toEqual({ complete: true, value: 'false' });
    }
  });
});

it('adds both surtaxes on Schedule 2 when capital gain distributions are the only investment income', () => {
  const graph = graphFor(returnWithW2s([250_000], [4_075]) +
    'form1099Divs: [{ payer: Example Fund, capitalGainDistributions: 10000 }]\n');
  expectLines(graph, {
    form8960Line5a: 10_000, form8960Line17: 380, schedule2Line6: 380,
    form8959Line7: 450, schedule2Line17b: 450, schedule2Line21: 830, line21OfSchedule2: 830,
  });
});
