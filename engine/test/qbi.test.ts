import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { loadDictionary } from '../src/dictionary.js';
import { buildGraph, readFact } from '../src/graph.js';
import { parseReturn } from '../src/input/schema.js';
import { toPersister } from '../src/input/toPersister.js';

const dictionary = loadDictionary({ taxYear: 2026 });
const header = readFileSync(new URL('../fixtures/synthetic/single-w2-400k-ty2026.yaml', import.meta.url), 'utf8')
  .split('w2s:')[0];

function returnWithDividends(wages: number, ordinary: number, qualified: number, reit: number) {
  return header + `w2s:
  - employer: Example Corp
    wages: ${wages}
    federalWithholding: 0
    socialSecurityWages: ${Math.min(wages, 184_500)}
    medicareWages: ${wages}
    medicareWithheld: ${(wages * 0.0145).toFixed(2)}
form1099Divs:
  - payer: Example Fund
    ordinaryDividends: ${ordinary}
    qualifiedDividends: ${qualified}
    section199ADividends: ${reit}
`;
}

function expectFacts(yaml: string, expected: Record<string, number | boolean>) {
  const graph = buildGraph(dictionary, toPersister(parseReturn(yaml)));
  for (const [name, amount] of Object.entries(expected)) {
    const path = '/' + name;
    const value = typeof amount === 'number' ? amount.toFixed(2) : String(amount);
    expect(readFact(graph, path), path).toEqual({ complete: true, value });
  }
}

describe('Form 8995 REIT deduction', () => {
  it('A deducts Box 5 above the 8995-A threshold and preserves AGI and surtaxes', () => {
    expectFacts(returnWithDividends(300_000, 10_000, 0, 10_000), {
      agi: 310_000, taxableIncomeBeforeQbiDeduction: 293_900, form8995Line12: 0,
      form8995Line14: 58_780, form8995Line9: 2_000, qualifiedBusinessIncomeDeduction: 2_000,
      taxableIncome: 291_900, tentativeTaxFromTaxableIncome: 70_934,
      form8959Line7: 900, form8960Line17: 380, totalTax: 72_214, form8995ARequired: true,
    });
  });

  it('B limits the REIT deduction to 20% of taxable income before QBI', () => {
    expectFacts(returnWithDividends(10_000, 10_000, 0, 10_000), {
      agi: 20_000, taxableIncomeBeforeQbiDeduction: 3_900, form8995Line14: 780,
      qualifiedBusinessIncomeDeduction: 780, taxableIncome: 3_120, form8995ARequired: false,
    });
  });

  it('C excludes qualified dividends from the income limit', () => {
    expectFacts(returnWithDividends(16_100, 25_000, 15_000, 10_000), {
      taxableIncomeBeforeQbiDeduction: 25_000, form8995Line12: 15_000, form8995Line13: 10_000,
      form8995Line14: 2_000, form8995Line9: 2_000, qualifiedBusinessIncomeDeduction: 2_000,
    });
  });

  it('D rejects Box 5 above Box 1a before rounding', () => {
    expect(() => parseReturn(returnWithDividends(10_000, 100, 0, 100.01)))
      .toThrow('form1099Divs[0] box 5 must not exceed box 1a');
  });

  it('checks the sum of boxes 1b and 5 in cents on each statement', () => {
    const valid = returnWithDividends(10_000, 0.30, 0.10, 0.20);
    expect(parseReturn(valid).form1099Divs).toHaveLength(1);

    const invalid = valid +
      '  - { payer: Another Fund, ordinaryDividends: 0.29, qualifiedDividends: 0.10, section199ADividends: 0.20 }\n';
    expect(() => parseReturn(invalid))
      .toThrow('form1099Divs[1]: boxes 1b and 5 together must not exceed box 1a');
  });

  it('E leaves the M4 high-income return unchanged without Box 5', () => {
    const yaml = readFileSync(new URL('../fixtures/synthetic/single-w2-400k-ty2026.yaml', import.meta.url), 'utf8');
    expectFacts(yaml, {
      qualifiedBusinessIncomeDeduction: 0, form8995ARequired: false, agi: 400_000,
      taxableIncome: 383_900, form8959Line7: 1_800, form8960Line17: 0,
      totalTax: 104_934, totalPayments: 91_800,
    });
  });

  it('subtracts net long-term gain after short-term losses from the income limit', () => {
    const yaml = returnWithDividends(16_100, 5_000, 4_000, 1_000) +
      '  - payer: Example REIT\n    ordinaryDividends: 9000\n    section199ADividends: 9000\n' +
      '    capitalGainDistributions: 3000\ncarryoverIn: { shortTermCapitalLoss: 1000 }\n';
    expectFacts(yaml, {
      taxableIncomeBeforeQbiDeduction: 16_000, form8995Line12: 6_000,
      form8995Line14: 2_000, qualifiedBusinessIncomeDeduction: 2_000,
    });
  });

  it('subtracts the long-term Form 8949 gain and qualified dividends from the income limit', () => {
    const yaml = returnWithDividends(15_100, 10_000, 1_000, 9_000) + `form1099Bs:
  - broker: Example Brokerage
    lots:
      - { description: Example Fund, dateAcquired: various, dateSold: 2026-10-01,
          proceeds: 5000, reportedBasis: 1000, term: long, basisReportedToIrs: true }
`;
    // The $4,000 Form 8949 gain flows to Schedule D lines 15 and 16.
    // Form 8995 line 11 = $15,100 + $10,000 + $4,000 - $16,100 = $13,000.
    // Line 12 = $4,000 + $1,000 = $5,000, so line 13 = $8,000 and line 14 = $1,600.
    // Line 10 = 20% of $9,000 = $1,800, so line 15 uses the $1,600 limit.
    expectFacts(yaml, {
      scheduleDLine15: 4_000, scheduleDLine16: 4_000,
      form8995Line10: 1_800, form8995Line11: 13_000, form8995Line12: 5_000,
      form8995Line13: 8_000, form8995Line14: 1_600, qualifiedBusinessIncomeDeduction: 1_600,
      taxableIncome: 11_400,
    });
  });

  it('includes the deductible capital loss in AGI and floors net capital gain at zero', () => {
    const yaml = returnWithDividends(15_100, 10_000, 1_000, 9_000) + `form1099Bs:
  - broker: Example Brokerage
    lots:
      - { description: Example Fund, dateAcquired: various, dateSold: 2026-10-01,
          proceeds: 1000, reportedBasis: 6000, term: long, basisReportedToIrs: true }
`;
    // Schedule D line 16 is a $5,000 loss. Line 21 limits the loss in AGI to $3,000.
    // Form 8995 line 11 = $15,100 + $10,000 - $3,000 - $16,100 = $6,000.
    // Line 12 = $0 net capital gain + $1,000 qualified dividends. Line 13 = $5,000.
    // Line 14 = 20% of $5,000 = $1,000, below the $1,800 on line 10.
    expectFacts(yaml, {
      scheduleDLine16: -5_000, scheduleDLine21: -3_000,
      form8995Line10: 1_800, form8995Line11: 6_000, form8995Line12: 1_000,
      form8995Line13: 5_000, form8995Line14: 1_000, qualifiedBusinessIncomeDeduction: 1_000,
      taxableIncome: 5_000,
    });
  });

  it('allows no deduction when Form 8995 line 11 is negative', () => {
    // Line 11 = $1,000 + $5,000 - $16,100 = -$10,100. Line 13 floors the result at zero.
    expectFacts(returnWithDividends(1_000, 5_000, 0, 5_000), {
      form8995Line10: 1_000, form8995Line11: -10_100, form8995Line13: 0, form8995Line14: 0,
      qualifiedBusinessIncomeDeduction: 0, totalTax: 0,
    });
  });

  it('rounds the sum of REIT dividends once before applying 20%', () => {
    const yaml = returnWithDividends(40_000, 2, 0, 1.24) +
      '  - payer: Another REIT\n    ordinaryDividends: 2\n    section199ADividends: 1.24\n';
    expectFacts(yaml, { form8995Line6: 2, qualifiedBusinessIncomeDeduction: 0 });
  });

  it('treats an omitted box 5 in persisted facts as zero before the income limit is complete', () => {
    const yaml = returnWithDividends(40_000, 100, 0, 0) + 'answers: { canBeClaimed: true }\n';
    const facts = toPersister(parseReturn(yaml));
    for (const path of Object.keys(facts)) {
      if (path.endsWith('/writableSection199ADividends')) {
        delete facts[path];
      }
    }
    const graph = buildGraph(dictionary, facts);
    expect(readFact(graph, '/form8995Line14').complete).toBe(false);
    expect(readFact(graph, '/qualifiedBusinessIncomeDeduction')).toEqual({ complete: true, value: '0.00' });
  });

  it('uses Form 8995 at the threshold and 8995-A one dollar above it', () => {
    expectFacts(returnWithDividends(217_750, 100, 0, 100), { form8995ARequired: false });
    expectFacts(returnWithDividends(217_751, 100, 0, 100), { form8995ARequired: true });
  });
});

it.each([
  ['qualifiedSurvivingSpouse', 201_750],
  ['headOfHousehold', 201_750],
  ['marriedFilingSeparately', 201_775],
  ['marriedFilingJointly', 403_500],
])('uses the TY2026 Form 8995 threshold for persisted status %s', (filingStatus, threshold) => {
  const facts = toPersister(parseReturn(returnWithDividends(60_000, 100, 0, 100)));
  facts['/filingStatus'] = {
    $type: 'gov.irs.factgraph.persisters.EnumWrapper',
    item: { enumOptionsPath: '/filingStatusOptions', value: [filingStatus] },
  };
  const graph = buildGraph(dictionary, facts);
  expect(readFact(graph, '/form8995TaxableIncomeThreshold'))
    .toEqual({ complete: true, value: threshold.toFixed(2) });
});
