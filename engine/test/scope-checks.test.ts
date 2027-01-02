import { fileURLToPath } from 'node:url';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { runCli } from '../src/cli.js';
import { evaluateKnockouts } from '../src/graph.js';
import { graphFor } from './helpers.js';

const fixture = (name: string) => new URL(`../fixtures/synthetic/${name}`, import.meta.url);

describe('scope checks on the synthetic $400,000 return', () => {
  it('F3 Knockouts from flow dependencies and submission markers', () => {
    const { fired, unresolved, clear } = evaluateKnockouts(graphFor(readFileSync(fixture('single-w2-400k.yaml'), 'utf8')));
    expect(fired.map(({ instancePath }) => instancePath)).not.toContain('/knockoutMedicareWages');
    expect(fired.map(({ instancePath }) => instancePath)).toContain('/flowIncomplete');
    expect(unresolved.map(({ instancePath }) => instancePath)).toContain('/dependentsRequiredToFile');
    expect(unresolved.some(({ instancePath, firesWhen }) => instancePath === '/incomeSourcesSupported' && !firesWhen)).toBe(true);
    expect(clear).toBeGreaterThan(0);
  }, 10_000);

  it.each([
    // Form 8959 line 6 floors $60,000 - $200,000 at zero, so line 7 is $0.
    ['single-w2-60k.yaml', '0.00'],
    // Form 8959 line 7 is line 6 ($400,000 - $200,000) × 0.9% = $1,800.
    ['single-w2-400k.yaml', '1800.00'],
  ])('F3 eval of %s reports unresolved checks without a tax-scope warning', (name, medicareTax) => {
    const path = fileURLToPath(fixture(name));
    const output: string[] = [];
    const stderr: string[] = [];
    runCli(['eval', path, '/knockoutMedicareWages', '/form8959Line7'],
      (line) => output.push(line), (line) => stderr.push(line));
    expect(output).toEqual(['/knockoutMedicareWages\tfalse', `/form8959Line7\t${medicareTax}`]);
    expect(stderr.filter((line) => line.startsWith('Warning:'))).toEqual([]);
    expect(stderr.some((line) => /^[1-9]\d* tax-scope knockout checks unresolved$/.test(line))).toBe(true);

    const verbose: string[] = [];
    runCli(['eval', path, '/totalTax', '--verbose'], () => {}, (line) => verbose.push(line));
    expect(verbose.find((line) => line.startsWith('Unresolved tax-scope checks:')))
      .toContain('/incomeSourcesSupported');
  }, 10_000);

  it('reports the hand-computed tax on the $400,000 return', () => {
    const output: string[] = [];
    runCli(['eval', fileURLToPath(fixture('single-w2-400k.yaml')), '/tentativeTaxFromTaxableIncome', '/totalTax', '/form6251Line11'],
      (line) => output.push(line), () => {});
    // Form 8959 line 7 is ($400,000 - $200,000) × 0.9% = $1,800, carried via Schedule 2 line 21 to Form 1040 line 23.
    expect(output).toEqual(['/tentativeTaxFromTaxableIncome\t105265.00', '/totalTax\t107065.00', '/form6251Line11\t0.00']);
  });

  it('F3 warns that total tax is incomplete even when eval requests a different fact', () => {
    const directory = mkdtempSync(join(tmpdir(), 'engine-incomplete-tax-'));
    try {
      const inputPath = join(directory, 'input.yaml');
      writeFileSync(inputPath, readFileSync(fixture('single-w2-60k.yaml'), 'utf8') + 'answers: { canBeClaimed: true }\n');
      const stderr: string[] = [];
      runCli(['eval', inputPath, '/agi'], () => {}, (line) => stderr.push(line));
      expect(stderr).toContain('Warning: /totalTax is incomplete (/totalTaxIsIncomplete)');
    } finally {
      rmSync(directory, { recursive: true });
    }
  });

  it('F7 evaluates the Section 199A deduction', () => {
    const directory = mkdtempSync(join(tmpdir(), 'engine-section-199a-'));
    try {
      const yamlPath = join(directory, 'input.yaml');
      const input = readFileSync(fixture('single-w2-60k.yaml'), 'utf8');
      writeFileSync(yamlPath, input + 'form1099Divs: [{ payer: Example Fund, ordinaryDividends: 100, section199ADividends: 100 }]\n');
      const stderr: string[] = [];
      const output: string[] = [];
      runCli(['eval', yamlPath, '/qualifiedBusinessIncomeDeduction'],
        (line) => output.push(line), (line) => stderr.push(line));
      expect(output).toEqual(['/qualifiedBusinessIncomeDeduction\t20.00']);
      expect(stderr.filter((line) => line.startsWith('Warning:'))).toEqual([]);
    } finally {
      rmSync(directory, { recursive: true });
    }
  });
});
