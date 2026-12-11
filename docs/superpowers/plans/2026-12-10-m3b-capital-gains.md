# M3b Capital Gains: Form 8949, Schedule D and the 28%/25% Rates — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Compute gains and losses from broker statements, with basis and wash-sale adjustments, and tax them correctly, including collectibles (28%) and unrecaptured §1250 gain (25%).

**Architecture:**
- A new `capitalGains.xml` module holds a `/form8949Lots` collection (one item per lot) and the Form 8949 / Schedule D totals.
- `scheduleDTaxWorksheet.xml` implements the 47-line Schedule D Tax Worksheet, alongside the 28% Rate Gain and Unrecaptured §1250 Gain worksheets.
- Line 16 routes to the Schedule D Tax Worksheet when Schedule D line 18 or 19 is positive, else to the QDCG worksheet (M3a), else to ordinary tax.
- Two more copies of the tax computation are added, for worksheet lines 44 and 46, with the J11 structure test.
- A minimal `carryoverIn:` YAML block feeds capital loss carryovers. The full carryover design is M11.

**Spec:** [../specs/2026-12-10-tax-engine-design.md](../specs/2026-12-10-tax-engine-design.md) (M3 row).

## What these forms compute (plain language)

- **Form 8949** lists each sale: what was sold, the dates, proceeds, cost basis, and any adjustment with a code. Sales are grouped by **box**:
  - A, B, D or E: the broker sent a 1099-B. A and D mean basis was reported to the IRS (covered); B and E mean it wasn't (noncovered).
  - C or F: no 1099-B.

  A to C are short-term (held a year or less); D to F are long-term. Boxes G–L cover digital assets and are out of scope.
- **Adjustment codes** used here, from the 2026 draft Form 8949 instructions (https://www.irs.gov/pub/irs-dft/i8949--dft.pdf), "How To Complete Form 8949, Columns (f) and (g)":
  - **B:** the basis on the 1099-B is wrong. Typical for RSUs and ESPP, where brokers report $0 or the purchase price instead of including the income already taxed on the W-2. The adjustment equals reported basis minus correct basis, so a too-low reported basis gives a negative adjustment that reduces the gain.
  - **W:** wash sale. A loss is disallowed because a substantially identical security was bought within 30 days. The broker reports it in box 1g, and the adjustment adds it back.
  - **E:** selling expenses not reflected on the form.
  - **C:** collectibles, such as gold/silver grantor-trust ETFs. The lot's long-term gain is taxed at up to 28%.

  Column (h) = proceeds (d) − basis (e) + adjustment (g).
- **Schedule D** nets short-term and long-term:
  - **Short-term:** lines 1a–7, with the short-term carryover on line 6.
  - **Long-term:** lines 8a–15. Capital gain distributions from 1099-DIV go on line 13; the long-term carryover on line 14.
  - **Combined:** line 16.
  - **Loss limit:** a net loss is deductible only up to $3,000 ($1,500 MFS) on line 21, and the rest carries forward.
  - **Special-rate gains:** line 18 is collectibles gain from the 28% Rate Gain Worksheet; line 19 is unrecaptured §1250 gain (REIT box 2b) from its worksheet.
- **Schedule D Tax Worksheet:** like the QDCG worksheet, but it carves out 25% and 28% layers before applying 0/15/20%. Its thresholds:
  - line 15: the 0% maximum
  - line 19: the 32% bracket floor, i.e. the bracket 4 ceiling: $201,775 single
  - line 26: the 15% maximum

  It needs "tax on" for line 21 (line 44) and for line 1 (line 46).
- **Capital Loss Carryover Worksheet** (Schedule D instructions) splits next year's carryover into short- and long-term. M3b computes it as derived facts; M11 writes them to `carryover-out.yaml`.

Sources, saved locally:
- 2026 draft Schedule D instructions: https://www.irs.gov/pub/irs-dft/i1040sd--dft.pdf. The Schedule D Tax Worksheet starts at text line ~1245, the 28% Rate Gain Worksheet at ~1054, the §1250 worksheet at ~1132.
- 2026 draft Form 8949 instructions.
- Rev. Proc. 2025-32 §4.01 and §4.03.

## Global Constraints

- As M3a: DF baseline 173/20, DF dictionary checks all-pass, strict YAML, no silent fallbacks.
- Digital assets (boxes G–L, 1099-DA), Form 4797, 4684, 6252, 4952, QOF codes (Y/Z), and section 1202 exclusion: reject with "not supported" if the input could express them. Otherwise leave them out of the schema.
- Undetermined-term lots (1099-B box 2 blank) must be given a term in the YAML. Otherwise error.

## Review Focus

1. **A wash-sale adjustment larger than the loss.** Gain after W must not go above zero for that lot. A broker can't disallow more than the loss, so treat it as an input error.
2. **RSU lot with reported basis $0 and corrected basis.** The gain must equal proceeds − corrected basis. Test the ESPP-style case too, where reported basis is the purchase price and correct basis adds the ordinary income.
3. **Net loss with both short- and long-term parts, plus carryovers.** The deduction caps at $3,000, and the split of the carryover must match the worksheet.
4. **Collectibles loss.** A 28% loss reduces the 28% bucket, never below zero.
5. **No Schedule D items at all.** Line 16 is unchanged from M3a (QDCG or ordinary).

---

### Task 1: Lots, Form 8949 and Schedule D totals

**Files:**
- Create `direct-file/backend/src/main/resources/tax/capitalGains.xml`.
- Modify `income.xml`: line 7 becomes Schedule D line 16, or line 21 if a loss; when no Schedule D is required, it stays M3a's capital gain distributions.
- Modify the yearConstants modules for the loss limits: 3,000 and 1,500 under IRC §1211(b), statutory, so cite the statute.
- YAML `form1099Bs[]`: `broker`, then `lots[]` with:
  - `description`, `dateAcquired` (date or `various`), `dateSold`
  - `proceeds` (1d), `reportedBasis` (1e or null), `accruedMarketDiscount` (1f), `washSaleDisallowed` (1g)
  - `term` (`short`|`long`), `basisReportedToIrs` (bool, box 12), `collectible` (bool)
  - optional `correctBasis` (code B), optional `sellingExpenses` (code E)
- YAML `otherSales[]` uses the same lot shape without a broker, for boxes C/F.
- Update `input-mapping.md`.

- [ ] Failing tests (TY2026 single, wages 100,000 unless stated):
  - **Wash sale.** Proceeds 9,000, basis 10,000, 1g 1,000, short, covered → box A, code W, adj +1,000, gain 0.
  - **RSU.** Proceeds 5,000, reported basis 0, correctBasis 4,950, short, noncovered → box B, code B, adj −4,950, gain 50.
  - **Collectible.** Proceeds 30,000, basis 10,000, long, collectible, covered → box D, code C, gain 20,000. Schedule D line 18 = 20,000.
  - **Loss limit.** Short-term loss 10,000 (proceeds 0, basis 10,000) and long-term gain 2,000:
    - line 7 = −10,000, line 15 = 2,000, line 16 = −8,000, line 21 = −3,000
    - AGI 97,000; taxable 80,900
    - tax via the table midpoint 80,925: 5,800 + 22% × 30,525 = 12,515.50 → **12,516**
    - ST carryover 5,000, LT carryover 0
  - **Carryover in.** `carryoverIn.shortTermCapitalLoss: 4,000` with a short-term gain of 1,000 → line 6 = 4,000, line 7 = −3,000.
  - 1g greater than the loss → error. Undetermined term → error.

### Task 2: 28% Rate Gain and Unrecaptured §1250 worksheets

**Files:** `scheduleDTaxWorksheet.xml`, the worksheet facts for Schedule D lines 18 and 19. Unblock 1099-DIV box 2b and 2d from M3a's schema.

- 28% worksheet lines 1–7:
  - line 1: collectible lots' gain on Form 8949 Part II
  - line 4: 1099-DIV box 2d
  - line 5: long-term carryover, as a negative
  - line 6: Schedule D line 7 if it's a loss
  - lines 2 and 3 are 0 (no §1202, no Form 4684)
  - line 7 floors at zero
- §1250 worksheet: only the 1099-DIV box 2b path applies (line 11 of that worksheet). The other lines are 0 because property sales are out of scope. Cite each line in its Description.

- [ ] Failing tests:
  - Collectible gain 20,000 with a short-term loss of 5,000 → line 18 = 15,000.
  - Box 2d = 3,000 → line 18 includes it.
  - Box 2b = 4,000 → line 19 = 4,000.

### Task 3: Schedule D Tax Worksheet and line 16 routing

**Files:** `scheduleDTaxWorksheet.xml` (`/sdtwLine1` … `/sdtwLine47`), `taxCalculations.xml` routing, and two more tax-on copies: `/ordinaryTaxOnSdtwLine21` and `/ordinaryTaxOnSdtwLine1`. Line 46 may reuse `/ordinaryTaxOnTaxableIncome`, since line 1 is taxable income; say so in a comment. Extend the J11 structure test to every copy. Form 4952 lines 3–5 are 0.

- [ ] Failing tests. Hand calculations by the Coordinator from the 2026 draft worksheet; do not change the expected values.
  - **D1: collectibles only.** Wages 300,000; one long-term collectible lot with gain 20,000.
    - Taxable 303,900.
    - Lines: 7 = 20,000; 9 = 20,000; 10 = 20,000; 11 = 20,000; 13 = 0; 18 = 283,900; 19 = 201,775; 21 = 283,900; 29 = 20,000; 30 = 0; 42 = 20,000.
    - Line 43 = 5,600. Line 44 = tax on 283,900 = 58,448 + 35% × 27,675 = 68,134.25. Line 45 = 73,734.25.
    - Line 46 = tax on 303,900 = 75,134.25.
    - **Line 16 = 73,734.**
  - **D2: mixed.** Wages 300,000; 1099-DIV 1a = 1b = 5,000, 2a = 2b = 4,000; long-term stock lot gain 30,000; long-term collectible lot gain 10,000.
    - Schedule D line 15 = 44,000; line 18 = 10,000; line 19 = 4,000. Taxable 332,900.
    - Lines: 6 = 5,000; 9 = 44,000; 10 = 49,000; 11 = 14,000; 12 = 14,000; 13 = 35,000; 14 = 297,900; 17 = 49,450; 21 = 283,900; 22 = 0; 23 = 35,000; 29 = 49,000; 30 = 35,000.
    - Line 31 = 5,250. Line 35 = 4,000. Line 39 = 4,000. Line 40 = 1,000. Line 42 = 10,000. Line 43 = 2,800.
    - Line 44 = 68,134.25. Line 45 = 77,184.25. Line 46 = tax on 332,900 = 85,284.25.
    - **Line 16 = 77,184.**
  - **D3:** no line 18/19 amounts → routes to QDCG. M3a case A is unchanged at 39,734.
- [ ] ★ Candidate owner exercise (J10).

### Task 4 (Coordinator)

ARCHITECTURE teaching section on lots → 8949 → Schedule D → worksheets. DECISIONS for the collectible flag (per lot; the broker's form may not mark it) and for the undetermined-term rule. PR.
