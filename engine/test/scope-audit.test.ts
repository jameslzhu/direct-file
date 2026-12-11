import { fileURLToPath } from 'node:url';
import { runCli } from '../src/cli.js';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { renderScopeAudit } from '../scripts/scope-audit.js';

describe('scope audit of the synthetic $400,000 return', () => {
  const fixture = new URL('../fixtures/synthetic/single-w2-400k.yaml', import.meta.url);
  let report: string;

  beforeAll(() => {
    report = renderScopeAudit(readFileSync(fixture, 'utf8'));
  });

  it('matches the committed scope audit', () => {
    const audit = new URL('../../docs/audits/m1-scope-audit.md', import.meta.url);
    expect(readFileSync(audit, 'utf8')).toBe(report);
  });

  it('F3 Knockouts from flow dependencies and submission markers', () => {
    const fired = report.split('### Fired\n')[1].split('### Unresolved')[0];
    const unresolved = report.split('### Unresolved')[1].split('### Clear')[0];
    expect(fired).not.toContain('`/knockoutMedicareWages`');
    expect(fired).toContain('`/flowIncomplete`');
    expect(unresolved).toContain('`/dependentsRequiredToFile`');
    expect(unresolved).toContain('`/incomeSourcesSupported` (fires when false)');
    expect(report).toMatch(/### Clear \([1-9]\d*\)/);

    for (const [fixture, medicareTax] of [
      // Form 8959 line 6 floors $60,000 - $200,000 at zero, so line 7 is $0.
      ['single-w2-60k.yaml', '0.00'],
      // Form 8959 line 7 is line 6 ($400,000 - $200,000) × 0.9% = $1,800.
      ['single-w2-400k.yaml', '1800.00'],
    ]) {
      const path = fileURLToPath(new URL(`../fixtures/synthetic/${fixture}`, import.meta.url));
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
    }
  }, 10_000);

  it('F3 warns that total tax is incomplete even when eval requests a different fact', () => {
    const directory = mkdtempSync(join(tmpdir(), 'engine-incomplete-tax-'));
    try {
      const inputPath = join(directory, 'input.yaml');
      const input = readFileSync(new URL('../fixtures/synthetic/single-w2-60k.yaml', import.meta.url), 'utf8');
      writeFileSync(inputPath, input + 'answers: { canBeClaimed: true }\n');
      const stderr: string[] = [];
      runCli(['eval', inputPath, '/agi'], () => {}, (line) => stderr.push(line));
      expect(stderr).toContain('Warning: /totalTax is incomplete (/totalTaxIsIncomplete)');
    } finally {
      rmSync(directory, { recursive: true });
    }
  });

  it('F7 evaluates the Section 199A deduction for YAML and persisted returns', () => {
    const directory = mkdtempSync(join(tmpdir(), 'engine-section-199a-'));
    try {
      const yamlPath = join(directory, 'input.yaml');
      const jsonPath = join(directory, 'input.json');
      const input = readFileSync(new URL('../fixtures/synthetic/single-w2-60k.yaml', import.meta.url), 'utf8');
      writeFileSync(yamlPath, input + 'form1099Divs: [{ payer: Example Fund, ordinaryDividends: 100, section199ADividends: 100 }]\n');
      runCli(['persist', yamlPath], (line) => writeFileSync(jsonPath, line), () => {});
      for (const path of [yamlPath, jsonPath]) {
        const stderr: string[] = [];
        const output: string[] = [];
        runCli(['eval', path, '/qualifiedBusinessIncomeDeduction'],
          (line) => output.push(line), (line) => stderr.push(line));
        expect(output).toEqual(['/qualifiedBusinessIncomeDeduction\t20.00']);
        expect(stderr.filter((line) => line.startsWith('Warning:'))).toEqual([]);
      }
    } finally {
      rmSync(directory, { recursive: true });
    }
  });

  it('F4 Derives dead stubs, secondary filer references and precision sites from the fact graph', () => {
    const directory = mkdtempSync(join(tmpdir(), 'engine-audit-'));
    try {
      cpSync(new URL('../../direct-file/backend/src/main/resources/tax/', import.meta.url), directory, { recursive: true });
      const tax = join(directory, 'taxCalculations.xml');
      const xml = readFileSync(tax, 'utf8')
        .replace('<Dependency path="/taxLessNonRefundableCredits" />', `<Dependency path="/taxLessNonRefundableCredits" />
            <Dependency path="/secondaryFilerAuditAdjustment" />`)
        .replace('</Facts>', `
    <Fact path="/auditUnusedLiteral"><Derived><Dollar>0</Dollar></Derived></Fact>
    <Fact path="/auditUsedLiteral"><Derived><Rational>1/10</Rational></Derived></Fact>
    <Fact path="/secondaryFilerAuditAdjustment">
      <Derived>
        <Subtract>
          <Minuend>
            <Add><Dollar>0</Dollar><Dependency path="/auditUsedLiteral" /></Add>
          </Minuend>
          <Subtrahends><Int>0</Int><Dependency path="/auditUsedLiteral" /></Subtrahends>
        </Subtract>
      </Derived>
    </Fact>
  </Facts>`);
      writeFileSync(tax, xml);

      const audit = renderScopeAudit(readFileSync(fixture, 'utf8'), directory);
      const reachable = audit.split('## Stubs\n')[1].split('\n## ')[0];
      const dead = audit.split('## Dead stubs\n')[1].split('\n## ')[0];
      const secondary = audit.split('## Secondary filer references in the total-tax closure\n')[1].split('\n## ')[0];
      const precision = audit.split('## Add and Subtract mixing Rational and Dollar\n')[1].split('\n## ')[0];
      expect(reachable + dead).not.toContain('yearConstants.xml');
      expect(reachable).toContain('`/auditUsedLiteral`');
      expect(dead).toContain('`/auditUnusedLiteral`');
      expect(dead).not.toContain('`/auditUsedLiteral`');
      expect(secondary).toContain('`/totalTax`');
      expect(secondary).toContain('`/secondaryFilerAuditAdjustment`');
      expect(precision).toContain('`/secondaryFilerAuditAdjustment` (Add, Subtract)');
    } finally {
      rmSync(directory, { recursive: true });
    }
  }, 10_000);

  it('reports key fact completeness within the report length limit', () => {
    const results = report.split('\n## Knockouts')[0];
    for (const path of ['/agi', '/taxableIncome', '/totalTax', '/totalPayments', '/balanceDue']) {
      expect(results).toMatch(new RegExp(`\\x60${path}\\x60[^\\n]*(?:complete|incomplete)`));
    }
    const output: string[] = [];
    runCli(['eval', fileURLToPath(fixture), '/tentativeTaxFromTaxableIncome'],
      (line) => output.push(line), () => {});
    expect(output).toEqual(['/tentativeTaxFromTaxableIncome\t105265.00']);
    // Form 8959 line 7 is ($400,000 - $200,000) × 0.9% = $1,800, carried via Schedule 2 line 21 to Form 1040 line 23.
    expect(results).toContain('`/totalTax` = 107065.00 (complete)');
    const [, products] = report.split('## Rational multiplied into Dollar\n');
    const scheduleProducts = products.split('\n## ')[0];
    expect(scheduleProducts).toContain('`/ordinaryRateScheduleOnTaxableIncome`');
    expect(scheduleProducts).toContain('`/ordinaryRateScheduleOnQdcgLine5`');
    expect(report.trimEnd().split('\n').length).toBeLessThan(400);
  });
});
