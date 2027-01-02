import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { literalsInFile, renderConstantsInventory } from '../scripts/constants-inventory.js';
import { defaultXmlDir } from '../src/dictionary.js';

describe('constants inventory', () => {
  const report = renderConstantsInventory();

  it('locates the TY2024 MFJ bracket ceiling and single standard deduction in the total-tax closure', () => {
    expect(report).toMatch(/yearConstants\.xml:\d+[^\n]*\/ordinaryRateMfjBracket1Ceiling[^\n]*\x6023200\x60 \| Yes \|/);
    expect(report).toMatch(/yearConstants\.xml:\d+[^\n]*\/standardDeductionSingle[^\n]*\x6014600\x60 \| Yes \|/);
  });

  it('lists stale TY2026 facts even when they contain a formula', () => {
    const staleSection = report.split('## TY2026 stale facts\n')[1];
    expect(staleSection).toMatch(/\/saversCreditOctDateForSameYearContribution\x60 \| STALE: TY2024 value, no TY2026 source yet/);
    expect(staleSection).toMatch(/\/alaskaPfdAmount\x60 \| STALE: TY2024 value, no TY2026 source yet/);
    expect(staleSection).not.toContain('/hsa');
  });

  it('includes flow knockout and submission-blocking dependencies in the static closure', () => {
    expect(report).toMatch(/yearConstants\.xml:\d+[^\n]*\/maxOasdiWagesOnMultipleW2sForOnePerson[^\n]*\x60168600\x60 \| Yes \|/);
    expect(report).toMatch(/form1099Rs\.xml:\d+[^\n]*\/form1099Rs\/\*\/writableDateOfPayment[^\n]*\x602025-01-01\x60 \| Yes \|/);
  });

  it.each([
    '/maxIndividualEducatorExpensesLimit',
    '/studentLoanPhaseOutComplete',
    '/maxCtcAmount',
    '/maxIncomeLimitForOther',
  ])('tags unmigrated year-dependent literals for %s', (path) => {
    expect(report).toContain(`\`${path}\` — year-dependent, not migrated`);
  });

  it('keeps nonzero dollar literals out of the ordinary tax schedule and standard deduction formulas', () => {
    const violations = ['taxCalculations.xml', 'standardDeduction.xml'].flatMap((file) => {
      const literals = literalsInFile(file, readFileSync(join(defaultXmlDir, file), 'utf8'));
      return literals.filter(({ tag, path }) => tag === 'Dollar' &&
        (file === 'standardDeduction.xml' || path.startsWith('/ordinaryRateScheduleOn') ||
          path === '/tentativeTaxFromTaxableIncome'));
    });
    const locations = violations.map(({ file, line, path, value }) => `${file}:${line}: ${path} contains <Dollar>${value}</Dollar>`);
    expect(locations, locations.join('\n')).toEqual([]);
  });
});
