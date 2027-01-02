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
import { graphFor } from './helpers.js';

const fixture = new URL('../fixtures/synthetic/single-w2-400k-ty2026.yaml', import.meta.url);
const wages = readFileSync(fixture, 'utf8');
const carryover = 'carryoverIn: { schemaVersion: 1, fromTaxYear: 2025, priorYear: { tax: 100000, agi: 380000, returnStatus: filedFullYear } }\n';
const baseline = wages + carryover;
let dictionary: FactDictionary;

beforeAll(() => {
  dictionary = loadDictionary({ taxYear: 2026 });
});

function value(graph: FactGraph, path: string) {
  const result = readFact(graph, path);
  expect(result.complete, path).toBe(true);
  if (result.complete) return result.value;
}

function annualLines(graph: FactGraph, ...lines: number[]) {
  return lines.map((line) => value(graph, `/form2210Line${line}`));
}

function installments(graph: FactGraph, line: number) {
  return [1, 2, 3, 4].map((quarter) => value(graph, `/form2210Q${quarter}Line${line}`));
}

describe('Form 2210 regular method', () => {
  it('S1: applies both safe harbors and carries cumulative installment shortfalls', () => {
    const graph = graphFor(baseline);
    expect(annualLines(graph, 1, 2, 3, 4, 5, 6, 7, 8, 9)).toEqual([
      '103134.00', '1800.00', '0.00', '104934.00', '94440.60',
      '91800.00', '13134.00', '110000.00', '94440.60',
    ]);
    expect(installments(graph, 10)).toEqual(Array(4).fill('23610.15'));
    expect(installments(graph, 11)).toEqual(Array(4).fill('22950.00'));
    expect(installments(graph, 14)).toEqual(['0.00', '660.15', '1320.30', '1980.45']);
    expect(installments(graph, 17)).toEqual(['660.15', '1320.30', '1980.45', '2640.60']);
    expect(value(graph, '/form2210PenaltyApplies')).toBe('true');
  });

  it('S2: carries a first-installment overpayment through the year', () => {
    const graph = graphFor(baseline + 'federalEstimatedPayments: [{ date: 2026-04-15, amount: 3000 }]\n');
    expect(annualLines(graph, 6)).toEqual(['91800.00']);
    expect(installments(graph, 12)).toEqual(['0.00', '2339.85', '1679.70', '1019.55']);
    expect(installments(graph, 17)).toEqual(Array(4).fill('0.00'));
    expect(installments(graph, 18)).toEqual(['2339.85', '1679.70', '1019.55', '359.40']);
    expect(value(graph, '/form2210PenaltyApplies')).toBe('false');
  });

  it('S3: uses the lower prior-year safe harbor when withholding alone covers it', () => {
    const graph = graphFor(baseline.replace('tax: 100000', 'tax: 80000'));
    expect(annualLines(graph, 8, 9)).toEqual(['88000.00', '88000.00']);
    expect(installments(graph, 10)).toEqual(Array(4).fill('22000.00'));
    expect(installments(graph, 17)).toEqual(Array(4).fill('0.00'));
    expect(value(graph, '/form2210PenaltyApplies')).toBe('false');
  });

  it.each([
    ['150000', '100000.00'],
    ['150000.01', '110000.00'],
  ])('S4: applies the AGI threshold at %s', (agi, annualPayment) => {
    const graph = graphFor(baseline.replace('agi: 380000', `agi: ${agi}`));
    expect(annualLines(graph, 8)).toEqual([annualPayment]);
  });

  it('S5: stops when tax less withholding falls below $1,000', () => {
    const graph = graphFor(baseline.replace('federalWithholding: 90000', 'federalWithholding: 103000'));
    expect(annualLines(graph, 7)).toEqual(['134.00']);
    expect(readFact(graph, '/form2210Q1Line10').complete).toBe(false);
    expect(value(graph, '/form2210PenaltyApplies')).toBe('false');
  });

  it('uses the no-prior-year-tax exception even when current tax exceeds withholding', () => {
    const graph = graphFor(wages + 'carryoverIn: { schemaVersion: 1, fromTaxYear: 2025, priorYear: { tax: 0, agi: -1000, returnStatus: filedFullYear, citizenOrResidentAllPriorYear: true } }\n');
    expect(annualLines(graph, 8, 9)).toEqual(['0.00', '0.00']);
    expect(value(graph, '/form2210PenaltyApplies')).toBe('false');
  });

  it.each([
    'returnStatus: notFiledOrShortYear',
    'returnStatus: notFiledOrShortYear, tax: 0, citizenOrResidentAllPriorYear: true',
    'returnStatus: notFiledOrShortYear, tax: 1000, agi: 1000',
  ])('skips line 8 and uses line 5 on line 9 with %s', (inputs) => {
    const graph = graphFor(wages + `carryoverIn: { schemaVersion: 1, fromTaxYear: 2025, priorYear: { ${inputs} } }\n`);
    expect(readFact(graph, '/form2210Line8').complete).toBe(false);
    expect(annualLines(graph, 5, 9)).toEqual(['94440.60', '94440.60']);
    expect(value(graph, '/form2210PenaltyApplies')).toBe('true');
  });

  it.each([
    [2026, true],
    [2026, false],
    [2025, true],
    [2025, false],
  ])('checks the no-filing-requirement exception for TY%s with residency %s', (year, residency) => {
    const yaml = wages.replace('taxYear: 2026', `taxYear: ${year}`) +
      `carryoverIn: { schemaVersion: 1, fromTaxYear: ${year - 1}, priorYear: { returnStatus: notRequiredToFile, citizenOrResidentAllPriorYear: ${residency} } }\n`;
    const graph = graphFor(yaml);
    expect(value(graph, '/form2210NoPriorYearTax')).toBe(String(residency));
    expect(value(graph, '/form2210PenaltyApplies')).toBe(String(!residency));
    expect(readFact(graph, '/form2210Line8').complete).toBe(false);
    expect(annualLines(graph, 9)).toEqual(residency ? ['0.00'] : annualLines(graph, 5));
  });

  it('requires zero prior tax and explicit residency when no filing was required', () => {
    const yaml = wages + 'carryoverIn: { schemaVersion: 1, fromTaxYear: 2025, priorYear: { returnStatus: notRequiredToFile } }\n';
    expect(() => parseReturn(yaml)).toThrow(/citizenOrResidentAllPriorYear is required/);
    expect(() => parseReturn(yaml.replace('notRequiredToFile', 'notRequiredToFile, tax: 1000')))
      .toThrow(/tax must be zero with notRequiredToFile/);
  });

  it('requires full-year citizenship or residency for the zero-liability exception', () => {
    const graph = graphFor(wages + 'carryoverIn: { schemaVersion: 1, fromTaxYear: 2025, priorYear: { tax: 0, agi: -1000, returnStatus: filedFullYear, citizenOrResidentAllPriorYear: false } }\n');
    expect(annualLines(graph, 8, 9)).toEqual(['0.00', '94440.60']);
    expect(value(graph, '/form2210PenaltyApplies')).toBe('true');
  });

  it('includes AMT and NIIT in the sum of lines 1 and 2', () => {
    const amtWages = readFileSync(new URL('../fixtures/synthetic/single-w2-60k-ty2026.yaml', import.meta.url), 'utf8')
      .replace('wages: 60000', 'wages: 150000');
    const graph = graphFor(amtWages + carryover +
      'form1099Divs: [{ payer: Example Fund, exemptInterestDividends: 50000, privateActivityBondInterestDividends: 50000, ordinaryDividends: 60000 }]\n');
    const [line1, line2] = annualLines(graph, 1, 2).map(Number);
    expect(Number(value(graph, '/form6251Line11'))).toBeGreaterThan(0);
    expect(line2).toBe(380);
    expect(line2).toBe(Number(value(graph, '/form8960Line17')));
    expect(line1 + line2).toBe(Number(value(graph, '/totalTax')));
  });

  it('uses the rounded Form 1040 line 25d withholding total on line 6', () => {
    const graph = graphFor(baseline.replace('federalWithholding: 90000', 'federalWithholding: 90000.49') +
      'form1099Ints: [{ payer: Example Bank, federalWithholding: 0.49 }]\n');
    expect(annualLines(graph, 6)).toEqual(['91800.00']);
    expect(annualLines(graph, 6)).toEqual([value(graph, '/totalWithholding')]);
  });

  it('uses actual dates for all due-date boundaries and keeps later payments in the 1040 total', () => {
    const graph = graphFor(baseline + `federalEstimatedPayments:
  - { date: 2026-04-15, amount: 100.14 }
  - { date: 2026-04-16, amount: 200.26 }
  - { date: 2026-06-15, amount: 300.11 }
  - { date: 2026-06-16, amount: 400 }
  - { date: 2026-09-15, amount: 500 }
  - { date: 2026-09-16, amount: 600 }
  - { date: 2027-01-15, amount: 700 }
  - { date: 2027-01-16, amount: 800 }
`);
    expect(installments(graph, 11)).toEqual(['23050.14', '23450.37', '23850.00', '24250.00']);
    expect(installments(graph, 17)).toEqual(['560.01', '719.79', '479.94', '0.00']);
    expect(value(graph, '/estimatedPayments')).toBe('3600.51');
    expect(value(graph, '/estimatedAndFromLastYear')).toBe('3601.00');
    expect(value(graph, '/totalPayments')).toBe('95401.00');
    expect(value(graph, '/form2210PenaltyApplies')).toBe('true');
  });

  it.each([
    '',
    'federalEstimatedPayments: [{ date: 2026-06-01, amount: 1 }]\n',
  ])('carries only reported cents through the installment worksheet with estimates %j', (payments) => {
    const graph = graphFor(wages.replace('federalWithholding: 90000', 'federalWithholding: 1000')
      .replace('medicareWithheld: 7600', 'medicareWithheld: 5800') +
      'carryoverIn: { schemaVersion: 1, fromTaxYear: 2025, priorYear: { tax: 1000.01, agi: 1000, returnStatus: filedFullYear } }\n' + payments);
    expect(annualLines(graph, 6, 9)).toEqual(['1000.00', '1000.01']);
    expect(installments(graph, 10)).toEqual(Array(4).fill('250.00'));
    const underpayments = installments(graph, 17);
    expect(underpayments).toEqual(Array(4).fill('0.00'));
    expect(value(graph, '/form2210PenaltyApplies')).toBe(String(underpayments.some((amount) => Number(amount) > 0)));
  });

  it('rounds line 9 before splitting it and rounds half-cent ties up', () => {
    const graph = graphFor(baseline.replace('tax: 100000', 'tax: 1000.05'));
    expect(annualLines(graph, 8, 9)).toEqual(['1100.06', '1100.06']);
    expect(installments(graph, 10)).toEqual(Array(4).fill('275.02'));
  });

  it.each([
    ['2027-02-01', 'false'],
    ['2027-02-02', 'true'],
  ])('applies the fourth-installment filing exception on %s when eligible', (date, penalty) => {
    const graph = graphFor(baseline + `returnFiledAndPaidDate: ${date}
federalEstimatedPayments:
  - { date: 2026-04-15, amount: 660.15 }
  - { date: 2026-06-15, amount: 660.15 }
  - { date: 2026-09-15, amount: 660.15 }
`);
    expect(installments(graph, 17)).toEqual(['0.00', '0.00', '0.00', '660.15']);
    expect(value(graph, '/form2210PenaltyApplies')).toBe(penalty);
  });

  it.each([
    ['2026-02-02', 'false'],
    ['2026-02-03', 'true'],
  ])('applies the TY2025 fourth-installment filing exception on %s (Jan 31, 2026 is a Saturday)', (date, penalty) => {
    const ty2025 = baseline.replace(/taxYear: 2026/, 'taxYear: 2025').replace('fromTaxYear: 2025', 'fromTaxYear: 2024');
    const graph = buildGraph(loadDictionary({ taxYear: 2025 }), toPersister(parseReturn(ty2025 + `returnFiledAndPaidDate: ${date}
federalEstimatedPayments:
  - { date: 2025-04-15, amount: 1312.88 }
  - { date: 2025-06-16, amount: 1312.88 }
`)));
    // Required installment 95,251.50 / 4 = 23,812.88 (90% of 105,835); withholding 22,950 per quarter.
    // Overpayments 450 -> 900 -> 37.12 carry forward; Q4 22,987.12 leaves 825.76 short.
    expect(installments(graph, 17)).toEqual(['0.00', '0.00', '0.00', '825.76']);
    expect(value(graph, '/form2210PenaltyApplies')).toBe(penalty);
  });

  it('keeps the earlier installment penalty when a return is filed and paid by the exception deadline', () => {
    const graph = graphFor(baseline + 'returnFiledAndPaidDate: 2027-02-01\n');
    expect(value(graph, '/form2210PenaltyApplies')).toBe('true');
  });

  it.each([
    [2025, '2026-04-15', '2026-04-16'],
    [2026, '2027-04-15', '2027-04-16'],
  ])('enforces filing and estimated payment date bounds for TY%s', (year, due, late) => {
    const yaml = wages.replace('taxYear: 2026', `taxYear: ${year}`);
    const payments = (date: string) => `federalEstimatedPayments: [{ date: ${date}, amount: 250 }]\n`;
    expect(() => graphFor(yaml + `returnFiledAndPaidDate: ${year}-12-31\n`))
      .toThrow(`returnFiledAndPaidDate must be after ${year}-12-31`);
    expect(() => graphFor(yaml + `returnFiledAndPaidDate: ${year + 1}-01-01\n`)).not.toThrow();
    expect(() => graphFor(yaml + payments(`${year - 1}-12-31`)))
      .toThrow(`date must be on or after ${year}-01-01`);
    expect(() => graphFor(yaml + payments(`${year}-01-01`))).not.toThrow();
    expect(() => graphFor(yaml + payments(due))).not.toThrow();
    for (const date of [late, '2028-01-01']) {
      expect(() => graphFor(yaml + payments(date)))
        .toThrow(`date must be on or before ${due}. Report a later payment with an extension or the return`);
    }
  });

  it('rejects a prior-year payment date in YAML and excludes it from persisted facts', () => {
    const payments = 'federalEstimatedPayments: [{ date: 2026-01-01, amount: 250 }]\n';
    expect(() => parseReturn(baseline + payments.replace('2026-01-01', '2025-12-31')))
      .toThrow('federalEstimatedPayments[0].date must be on or after 2026-01-01');
    const input = parseReturn(baseline + payments);
    input.federalEstimatedPayments![0].date = '2025-12-31';
    const graph = buildGraph(dictionary, toPersister(input));
    expect(installments(graph, 11)).toEqual(Array(4).fill('22950.00'));
    expect(value(graph, '/estimatedAndFromLastYear')).toBe('0.00');
  });

  it('carries both unpaid earlier balances and the current installment into the next period', () => {
    const graph = graphFor(baseline.replace('federalWithholding: 90000', 'federalWithholding: 0')
      .replace('medicareWithheld: 7600', 'medicareWithheld: 5800'));
    expect(installments(graph, 16)).toEqual(['0.00', '23610.15', '47220.30', '70830.45']);
    expect(installments(graph, 17)).toEqual(Array(4).fill('23610.15'));
  });

  it('requires explicit prior-year details for all Form 2210 CLI facts', () => {
    const file = fileURLToPath(fixture);
    const discard = () => {};
    expect(() => runCli(['eval', file, '/totalTax'], discard, discard)).not.toThrow();
    expect(() => runCli(['eval', file, '/form2210PenaltyApplies'], discard, discard))
      .toThrow('carryoverIn.priorYear is required for Form 2210');
    expect(() => runCli(['explain', file, '/form2210PriorYearAgiThreshold'], discard, discard))
      .toThrow('carryoverIn.priorYear is required for Form 2210');
    expect(() => parseReturn(wages + 'carryoverIn: { schemaVersion: 1, fromTaxYear: 2025, priorYear: { tax: 0 } }\n'))
      .toThrow('carryoverIn.priorYear.returnStatus must be filedFullYear, notFiledOrShortYear, or notRequiredToFile');
    expect(() => parseReturn(wages + 'carryoverIn: { schemaVersion: 1, fromTaxYear: 2025, priorYear: { tax: 0, returnStatus: filedFullYear } }\n'))
      .toThrow('prior-year tax and AGI required for Form 2210');
    expect(() => parseReturn(wages + 'carryoverIn: { schemaVersion: 1, fromTaxYear: 2025, priorYear: { tax: 0, agi: 0, returnStatus: filedFullYear } }\n'))
      .toThrow('carryoverIn.priorYear.citizenOrResidentAllPriorYear is required when tax is zero');
  });

  it('records and reports the same-name assumption for dated federal estimates', () => {
    const directory = mkdtempSync(join(tmpdir(), 'm9-form2210-'));
    try {
      const file = join(directory, 'return.yaml');
      const yaml = baseline + 'federalEstimatedPayments: [{ date: 2026-04-15, amount: 250 }]\n';
      writeFileSync(file, yaml);
      const messages: string[] = [];
      runCli(['eval', file, '/form2210PenaltyApplies'], () => {}, (message) => messages.push(message));
      expect(messages).toContain('  paidEstimatedTaxesOrFromLastYearUnderDifferentName: false');
      expect(value(graphFor(yaml), '/knockoutPaidEstimatedTaxesUnderDifferentLastName')).toBe('false');
    } finally {
      rmSync(directory, { recursive: true });
    }
  });
});
