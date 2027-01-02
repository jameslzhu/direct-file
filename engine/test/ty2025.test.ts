import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { literalsInFile } from '../scripts/constants-inventory.js';
import { readFact } from '../src/graph.js';
import { parseReturn } from '../src/input/schema.js';
import { expectFacts, graphFor } from './helpers.js';
import bracketTables from './fixtures/rp-24-40-tables.json';

const baseline = readFileSync(new URL('../fixtures/synthetic/single-w2-60k-ty2025.yaml', import.meta.url), 'utf8');

function yamlWithWages(wages: number, medicareWithheld = wages * 0.0145): string {
  return baseline
    .replace('wages: 60000', `wages: ${wages}`)
    .replace('socialSecurityWages: 60000', `socialSecurityWages: ${Math.min(176_100, wages)}`)
    .replace('medicareWages: 60000', `medicareWages: ${wages}`)
    .replace('medicareWithheld: 870', `medicareWithheld: ${medicareWithheld.toFixed(2)}`);
}

describe('TY2025 single-filer tax', () => {
  it('Y1 uses the tax-table midpoint at $60,000 in wages', () => {
    expectFacts(graphFor(baseline), {
      taxableIncome: 44_250, roundedTaxableIncome: 44_275,
      tentativeTaxFromTaxableIncome: 5_075, totalTax: 5_075,
    });
  });

  it('Y2 computes ordinary tax and Additional Medicare Tax at $400,000 in wages', () => {
    expectFacts(graphFor(yamlWithWages(400_000, 7_600)), {
      taxableIncome: 384_250, tentativeTaxFromTaxableIncome: 104_035, form8959Line7: 1_800, totalTax: 105_835,
    });
  });

  it.each([[300_000, 40_000], [600_000, 10_000]])('Y3 caps SALT at $%i in wages', (wages, deduction) => {
    expectFacts(graphFor(yamlWithWages(wages) + 'realEstateTaxes: 50000\n'), {
      scheduleALine5e: deduction,
    });
  });

  it('Y4 allows the full cash gift on Schedule A and zero on Form 1040 line 12f', () => {
    const gift = 'charitableCash:\n  - { organization: Example Charity, amount: 5000, type: public }\n';
    const graph = graphFor(yamlWithWages(300_000) + gift);
    expect(readFact(graph, '/wantsStandardDeduction')).toEqual({ complete: true, value: 'true' });
    expectFacts(graph, { scheduleALine15: 5_000, nonItemizerCharitableDeduction: 0 });
  });

  it('Y4 leaves itemized deductions intact in the top bracket', () => {
    const yaml = yamlWithWages(800_000) + `realEstateTaxes: 50000
charitableCash:
  - { organization: Example Charity, amount: 20000, type: public }
`;
    expectFacts(graphFor(yaml), {
      scheduleAItemizedWorksheetLine1: 30_000, scheduleAItemizedWorksheetLine8: 0, scheduleALine18: 30_000,
    });
  });

  it('buckets estimated payments using the TY2025 installment dates', () => {
    const graph = graphFor(baseline + `federalEstimatedPayments:
  - { date: 2025-04-15, amount: 100 }
  - { date: 2025-06-16, amount: 200 }
  - { date: 2025-06-17, amount: 300 }
  - { date: 2025-09-15, amount: 400 }
  - { date: 2026-01-15, amount: 500 }
`);
    expectFacts(graph, {
      federalEstimatedPaymentsQ1: 100, federalEstimatedPaymentsQ2: 200,
      federalEstimatedPaymentsQ3: 700, federalEstimatedPaymentsQ4: 500,
    });
  });
});

it('Y5 matches all 48 ordinary bracket constants to the Rev. Proc. 2024-40 table transcription', () => {
  const xml = readFileSync(new URL('../years/2025/yearConstants.xml', import.meta.url), 'utf8');
  const actual = literalsInFile('yearConstants.xml', xml)
    .filter(({ path }) => path.startsWith('/ordinaryRate'))
    .map(({ path, tag, value }) => [path, tag, Number(value)]);
  const expected = Object.entries(bracketTables).flatMap(([status, { ceilings, baseTaxes }]) => [
    ...ceilings.map((value, index) => [`/ordinaryRate${status}Bracket${index + 1}Ceiling`, 'Dollar', value]),
    ...baseTaxes.map((value, index) => [`/ordinaryRate${status}Bracket${index + 2}BaseTax`, 'Dollar', value]),
  ]);
  expect(actual.sort()).toEqual(expected.sort());
});

it('Y6 guards the TY2025 Schedule 1-A senior deduction through January 1, 1961', () => {
  for (const date of ['1960-06-01', '1961-01-01']) {
    expect(() => parseReturn(baseline.replace('1990-01-01', date))).toThrow(/Schedule 1-A.*senior deduction/);
  }
  expect(parseReturn(baseline.replace('1990-01-01', '1961-01-02')).taxYear).toBe(2025);
});
