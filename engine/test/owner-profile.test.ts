import { describe, expect, it } from 'vitest';
import { concretePaths, readFact } from '../src/graph.js';
import { expectFacts, graphFor } from './helpers.js';

// One synthetic TY2026 single filer who exercises the supported forms together.
// Every expected value below was worked out by hand from the 2026 forms and instructions and the
// constants cited in engine/years/2026/yearConstants.xml, before the engine was run, and was
// recomputed independently by a reviewer.
// All names are made up. Dollar figures are not a real return.
const ownerProfile = `taxYear: 2026
filingStatus: single
filer:
  dateOfBirth: 1985-03-14
  tin: "123456789"
w2s:
  # Example Corp: box 1 includes $120,000 of RSU income. Box 12 code W is a $4,400 payroll HSA
  # contribution through a cafeteria plan, excluded from boxes 1, 3 and 5 (Pub 15-B).
  # Box 6 = 1.45% x 330,000 + 0.9% x (330,000 - 200,000) = 4,785 + 1,170 = 5,955.
  - employer: Example Corp
    wages: 330000
    federalWithholding: 60000
    socialSecurityWages: 184500
    medicareWages: 330000
    medicareWithheld: 5955
    stateWithholding: 36000
    box12W: 4400
  # A second employer outside Social Security: box 3 is zero. Two Social Security-covered W-2s over
  # the wage base would hit DF's excess Social Security knockout, which the engine does not compute.
  - employer: Example State University
    wages: 120000
    federalWithholding: 12000
    socialSecurityWages: 0
    medicareWages: 120000
    medicareWithheld: 1740
    stateWithholding: 8000
hsa:
  coverage: selfOnly
  monthsCovered: 12
  personalContributions: 0
form1099Ints:
  - { payer: Example Treasury Brokerage, treasuryInterest: 4000 }
form1099Divs:
  - { payer: Example Equity Fund, ordinaryDividends: 26000, qualifiedDividends: 18000, section199ADividends: 6000 }
  - { payer: Example Muni Fund, exemptInterestDividends: 80000, privateActivityBondInterestDividends: 55000 }
form1099Bs:
  - broker: Example Brokerage
    lots:
      # RSU shares sold two days after vesting. The broker reported zero basis (covered), code B corrects it.
      - description: Example Corp RSU shares
        dateAcquired: 2026-03-16
        dateSold: 2026-03-18
        proceeds: 73200
        reportedBasis: 0
        correctBasis: 72000
        term: short
        basisReportedToIrs: true
      # A loss with $3,500 disallowed by the wash-sale rule (code W).
      - description: Example Tech shares, wash sale
        dateAcquired: 2026-01-20
        dateSold: 2026-05-12
        proceeds: 14000
        reportedBasis: 20000
        washSaleDisallowed: 3500
        term: short
        basisReportedToIrs: true
      # Short-term collectible (code C), taxed as ordinary income.
      - description: EXAMPLE FUND short-term gold ETF
        dateAcquired: 2026-02-10
        dateSold: 2026-07-14
        proceeds: 52100
        reportedBasis: 40000
        term: short
        collectible: true
        basisReportedToIrs: false
charitableNoncash:
  - organization: Example Donor Advised Fund
    type: daf
    description: Example Index Fund shares
    dateAcquired: 2020-06-15
    dateGiven: 2026-11-20
    fairMarketValue: 180000
    basis: 40000
    publiclyTraded: true
carryoverIn:
  schemaVersion: 1
  fromTaxYear: 2025
  priorYear: { tax: 60000, agi: 410000, returnStatus: filedFullYear }
federalEstimatedPayments:
  - { date: 2026-04-15, amount: 2000 }
  - { date: 2026-06-15, amount: 2000 }
  - { date: 2026-09-15, amount: 2000 }
  - { date: 2027-01-15, amount: 2000 }
`;

describe('owner-profile return, TY2026 single', () => {
  const graph = graphFor(ownerProfile);

  it('reports the Form 8949 lots and Schedule D', () => {
    // Column (g) = reported basis - correct basis for a covered lot, plus any wash-sale amount.
    // Gain (h) = proceeds - basis (e) + column (g).
    // RSU:       73,200 - 0 + (0 - 72,000)  = 1,200   (box A, code B)
    // Wash sale: 14,000 - 20,000 + 3,500    = -2,500  (box A, code W)
    // Gold ETF:  52,100 - 40,000 + 0        = 12,100  (box B because basis was not reported, code C)
    const lots = new Map((concretePaths(graph, '/form8949Lots/*') ?? []).map((path) => {
      const description = readFact(graph, `${path}/description`);
      return [description.complete ? description.value : path, path] as const;
    }));
    const expected = [
      ['Example Corp RSU shares', { box: 'A', code: 'B', basis: 0, columnG: -72_000, gain: 1_200 }],
      ['Example Tech shares, wash sale', { box: 'A', code: 'W', basis: 20_000, columnG: 3_500, gain: -2_500 }],
      ['EXAMPLE FUND short-term gold ETF', { box: 'B', code: 'C', basis: 40_000, columnG: 0, gain: 12_100 }],
    ] as const;
    for (const [description, lot] of expected) expectFacts(graph, lot, `${lots.get(description)}/`);

    // Schedule D line 1b (box A) = 1,200 - 2,500 = -1,300 and line 2 (box B) = 12,100.
    // Line 7 = -1,300 + 12,100 = 10,800. There are no long-term lots, so line 15 = 0 and
    // line 16 = 10,800, which Form 1040 line 7 carries.
    expectFacts(graph, {
      scheduleDLine1b: -1_300, scheduleDLine2: 12_100, scheduleDLine7: 10_800,
      scheduleDLine15: 0, scheduleDLine16: 10_800, capitalGainsOrLosses: 10_800,
    });
  });

  it('computes AGI, Schedule A and taxable income', () => {
    // Line 1a   W-2 box 1: 330,000 + 120,000 = 450,000
    // Line 2a   exempt-interest dividends 80,000 (not in income)
    // Line 2b   Treasury interest 4,000
    // Line 3b   ordinary dividends 26,000, line 3a qualified 18,000
    // Line 7    10,800
    // Line 11   AGI = 450,000 + 4,000 + 26,000 + 10,800 = 490,800 (the payroll HSA has no deduction)
    // HSA       self-only limit 4,400 is met by payroll contributions, so Form 8889 line 13 = 0
    expectFacts(graph, {
      wages: 450_000, taxExemptInterest: 80_000, interestIncome: 4_000,
      ordinaryDividends: 26_000, qualifiedDividends: 18_000, agi: 490_800,
    });
    expectFacts(graph, { hsaTotalContributionLimit: 4_400, hsaTotalDeductibleAmount: 0 }, '/primaryFiler/');

    // Schedule A line 5a = 36,000 + 8,000 = 44,000 of state income tax
    // Line 5e   cap is 40,400, with no phase-down because AGI 490,800 < 505,000 -> 40,400 (= line 7)
    // Gift      FMV 180,000 of long-term stock to a donor-advised fund is capital gain property
    //           (Worksheet 2 line 8). The 30% limit is 0.30 x 490,800 = 147,240, below the 50%
    //           limit of 245,400, so 180,000 - 147,240 = 32,760 exceeds it.
    // Floor     0.5% x 490,800 = 2,454 comes off the allowed gift: line 15 = 147,240 - 2,454 = 144,786
    // Carryover 32,760 over the limit + 2,454 floor-disallowed = 35,214 (the part not deducted)
    // Line 17   40,400 + 0 + 144,786 = 185,186 (above the 16,100 standard deduction, so itemize)
    // Line 18   AGI is below the 37% bracket start (640,600), so there is no limit: 185,186
    expectFacts(graph, {
      scheduleALine5a: 44_000, scheduleALine5e: 40_400, scheduleALine7: 40_400,
      charityWorksheet2Line29: 147_240, charityWorksheet2Line30: 147_240, charityWorksheet2Line31: 32_760,
      scheduleACharityFloor: 2_454, scheduleALine15: 144_786, charityCarryoverOutCapitalGain30: 35_214,
      scheduleAItemizedWorksheetLine1: 185_186, scheduleAItemizedWorksheetLine8: 0, scheduleALine18: 185_186,
      wantsStandardDeduction: false,
    });

    // REIT deduction: 20% x box 5 of 6,000 = 1,200, under 20% x (305,614 - 18,000) = 57,522.80
    // Taxable income before the deduction 305,614 is above 201,750, so Form 8995-A is required
    // Taxable income = 490,800 - 185,186 - 1,200 = 304,414
    expectFacts(graph, {
      qualifiedBusinessIncomeDeduction: 1_200, form8995ARequired: true, totalDeductions: 186_386, taxableIncome: 304_414,
    });
  });

  it('computes Form 1040 line 16 with the qualified dividends worksheet', () => {
    // QDCG line 5 = 304,414 - 18,000 = 286,414
    // Tax on 286,414 = 58,448 + 35% x (286,414 - 256,225) = 58,448 + 10,566.15 = 69,014.15
    // Line 23   = 15% x 18,000 + 69,014.15 = 71,714.15
    // Line 24   tax on 304,414 = 58,448 + 35% x 48,189 = 75,314.15
    // Line 25   smaller = 71,714.15, so Form 1040 line 16 = 71,714
    expectFacts(graph, { qdcgLine5: 286_414, qdcgLine23: 71_714.15, qdcgLine24: 75_314.15, tentativeTaxFromTaxableIncome: 71_714 });
  });

  it('computes AMT on Form 6251', () => {
    // Line 1b   taxable income 304,414. Line 2a  Schedule A taxes 40,400. Line 2g  private-activity bond
    // dividends 55,000. Line 4 AMTI = 304,414 + 40,400 + 55,000 = 399,814 (< 500,000, so no phaseout)
    // Line 5    exemption 90,100. Line 6 = 399,814 - 90,100 = 309,714
    // Part III  line 13 = 18,000 qualified dividends, line 17 = 309,714 - 18,000 = 291,714
    //           line 18 = 28% x 291,714 - 2% x 244,500 = 81,679.92 - 4,890 = 76,789.92
    //           line 31 = 15% x 18,000 = 2,700 (all qualified dividends fit the 15% band)
    //           line 38 = 79,489.92; line 39 = 28% x 309,714 - 4,890 = 81,829.92
    //           line 40 = the smaller = 79,489.92, so line 7 = 79,490
    // Line 10   regular tax 71,714. Line 11 AMT = 79,490 - 71,714 = 7,776
    expectFacts(graph, {
      form6251Line2a: 40_400, form6251Line2g: 55_000, form6251Line4: 399_814, form6251Line5: 90_100, form6251Line6: 309_714,
      form6251Line18: 76_789.92, form6251Line38: 79_489.92, form6251Line39: 81_829.92,
      form6251Line7: 79_490, form6251Line10: 71_714, form6251Line11: 7_776,
    });
  });

  it('computes NIIT and Additional Medicare Tax', () => {
    // Form 8960 line 8 NII = 4,000 + 26,000 + 10,800 = 40,800
    // Line 9b   state income tax 40,400 x 40,800 / 490,800 = 3,358.44 -> 3,358
    // Line 12   = 40,800 - 3,358 = 37,442. Line 15 = 490,800 - 200,000 = 290,800 is larger, so line 16 = 37,442
    // Line 17   = 3.8% x 37,442 = 1,422.80 -> 1,423
    // Form 8959 line 4 = 330,000 + 120,000 = 450,000. Line 6 = 450,000 - 200,000 = 250,000
    //           line 7 = 0.9% x 250,000 = 2,250 (also line 12, Schedule 2 line 17b)
    //           line 19 withheld = 5,955 + 1,740 = 7,695
    //           line 21 = 1.45% x 450,000 = 6,525, so line 22 = line 24 = 7,695 - 6,525 = 1,170
    expectFacts(graph, {
      form8960Line8: 40_800, form8960Line9b: 3_358, form8960Line12: 37_442, form8960Line17: 1_423,
      form8959Line6: 250_000, form8959Line7: 2_250, form8959Line12: 2_250,
      form8959Line19: 7_695, form8959Line21: 6_525, form8959Line24: 1_170,
    });
  });

  it('adds up total tax, payments and the Form 2210 required annual payment', () => {
    // Line 16 71,714 + AMT 7,776 = 79,490 (line 18); Schedule 2 line 21 = 1,423 + 2,250 = 3,673
    // Total tax = 79,490 + 3,673 = 83,163
    // Payments  W-2 withholding 72,000 + Form 8959 line 24 1,170 = 73,170; estimates 4 x 2,000 = 8,000
    //           total 81,170, so the balance due is 83,163 - 81,170 = 1,993
    // Form 2210 line 4 = 83,163; line 5 = 90% = 74,846.70; line 6 = 73,170; line 7 = 9,993
    //           line 8 = 110% x 60,000 = 66,000 (prior AGI 410,000 > 150,000); line 9 = smaller = 66,000
    expectFacts(graph, {
      totalTentativeTax: 79_490, schedule2Line21: 3_673, totalTax: 83_163,
      totalWithholding: 73_170, estimatedAndFromLastYear: 8_000, totalPayments: 81_170, balanceDue: 1_993,
      form2210Line4: 83_163, form2210Line5: 74_846.70, form2210Line6: 73_170, form2210Line7: 9_993,
      form2210Line8: 66_000, form2210Line9: 66_000,
    });
  });
});
