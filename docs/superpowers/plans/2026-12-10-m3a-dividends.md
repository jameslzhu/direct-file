# M3a Interest, Dividends and the Qualified Dividends Tax Worksheet — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tax qualified dividends and capital gain distributions at the 0/15/20% rates, starting from 1099-INT and 1099-DIV inputs, and fix DF's per-W-2 rounding.

**Architecture:** 1099-INT reuses DF's `interestReports` collection. A new `dividends.xml` module adds a `form1099Divs` collection. Form 1040 line 16 is routed through a new `qdcgWorksheet.xml` module that implements the 2026 Qualified Dividends and Capital Gain Tax Worksheet line by line. The "tax on an amount" computation is duplicated once per amount it is applied to (DECISIONS.md J11), because the fact graph has no functions.

**Tech Stack:** as M1.

**Spec:** [../specs/2026-12-10-tax-engine-design.md](../specs/2026-12-10-tax-engine-design.md) (M3 row and "Findings").

## What these forms compute (plain language)

- **1099-INT** reports interest. Box 1 is ordinary interest (Form 1040 line 2b). Box 3 is interest on US Treasury obligations, also on line 2b federally but exempt in California, so it is tracked separately. Box 8 is tax-exempt (municipal bond) interest. It goes on line 2a, which is informational and not taxed.
- **1099-DIV** reports dividends:
  - Box 1a, ordinary dividends: line 3b, taxed at ordinary rates.
  - Box 1b, qualified dividends: the part of 1a that gets the lower capital-gains rates; line 3a.
  - Box 2a, capital gain distributions from funds: treated as long-term gains.
  - Box 2b (unrecaptured §1250 gain, from REITs) and box 2d (collectibles gain): parts of 2a taxed at up to 25% and 28%. They force the Schedule D Tax Worksheet, which is M3b.
  - Box 5, §199A dividends: M5.
  - Box 7, foreign tax paid: a credit.
  - Box 12, exempt-interest dividends: line 2a.
- **Schedule B** lists interest and dividend payers. It is required when either total exceeds $1,500. It doesn't change the tax.
- **Qualified Dividends and Capital Gain Tax Worksheet** (1040 instructions, line 16). It splits taxable income into an ordinary part, taxed on the normal schedule, and a preferential part (qualified dividends plus net capital gain). The preferential part is taxed at 0% up to a threshold, 15% up to a second threshold, and 20% above that. The worksheet's last step takes whichever is smaller: this split computation or plain ordinary tax.
- **Foreign tax credit, de minimis election.** If all foreign tax came from passive income reported on 1099s and totals $300 or less ($600 MFJ), it can be claimed directly on Schedule 3 line 1 without Form 1116. Above that, Form 1116 is needed, and the engine stops with "not supported yet".

Sources, saved locally in `private/sources/irs/`:
- **2026 draft 1040 instructions:** https://www.irs.gov/pub/irs-dft/i1040gi--dft.pdf. They contain the worksheet with the 2026 thresholds $49,450 and $545,500 for single.
- **Rev. Proc. 2025-32 §4.03:** same thresholds, all statuses.
- **Instructions for Form 1099-DIV:** https://www.irs.gov/pub/irs-pdf/i1099div.pdf

## Global Constraints

- As M2: DF's baseline stays at 173 pass / 20 HSA failures, and DF's `src/fact-dictionary` checks stay all-pass. Removing a DF knockout in this milestone is allowed only for the interest and dividend scope this milestone adds. Each removal is listed in the handoff.
- New year-dependent figures go in `yearConstants` (TY2024 values from Rev. Proc. 2023-34 §3.03; TY2026 from Rev. Proc. 2025-32 §4.03).
- YAML stays strict: unknown keys error, as fixed in M1.
- Box 2b or 2d greater than zero, or box 7 above the de minimis limit, gives an error naming the box and "not supported until M3b" or "Form 1116 not supported".

## Review Focus

1. **Qualified dividends larger than ordinary dividends (1b > 1a).** Expect an input error.
2. **Taxable income smaller than qualified dividends** (large deductions). Worksheet line 10 caps at line 1, so tax is never negative. Test.
3. **Preferential income straddling both thresholds.** Test the 0%, 15% and 20% portions in one return.
4. **No dividends at all.** Line 16 must equal M2's ordinary tax exactly. Test both fixtures from M2.
5. **Two W-2s with cents.** Expect one rounding of the sum (T2). Test 50,000.50 × 2 → wages 100,001.

---

### Task 0: Make warnings and the audit useful

**Files:** `engine/src/dictionary.ts` (knockout derivation), `engine/src/cli.ts`, `engine/scripts/scope-audit.ts`, tests.

Since the M1 review, `eval` warns on every DF submission check, including UI-only ones such as `/flowIncomplete` and `/primaryFilerHasIncompleteFormW2s`. It also prints a count of about 80 "unresolved" checks. That buries the real signal, a tax-scope knockout like `/knockoutMedicareWages`.

- Classify each check as `tax-scope` or `ui`:
  - `tax-scope`: a knockout that rejects a tax situation, i.e. one reachable from `/flowIsKnockedOut`.
  - `ui`: flow completeness, "isDone" flags and missing display fields.

  Document the rule in `engine/input-mapping.md`.
- `eval` warns only on fired `tax-scope` knockouts. Unresolved `tax-scope` checks are summarized on one line, and `--verbose` lists them.
- The audit's stub section excludes the `yearConstants` module, since named constants are not stubs.

- [ ] Failing tests:
  - The 60k fixture prints no warnings.
  - The 400k fixture warns only on `/knockoutMedicareWages`, plus `/flowIsKnockedOut` as its parent, or just the leaf. Choose one and document it.
  - The audit stub list contains no `yearConstants.xml` entries.

### Task 1: Round once (T2)

**Files:** Modify `direct-file/backend/src/main/resources/tax/formW2s.xml` (the per-W-2 rounding at lines ~1142-1149) and whatever sums wages. Test: `engine/test/rounding.test.ts`.

- [ ] Failing test: two W-2s, $50,000.50 each, TY2026 → `/agi` = `100001.00`.
- [ ] Move rounding from each item to the summed line, as the 1040 instructions direct ("include cents when adding... round off only the total"). Box 2 withholding gets the same treatment.
- [ ] Engine suite green. Run the DF baseline and report any change. If DF tests encode per-item rounding, list them; don't edit DF tests.

### Task 2: 1099-INT input

**Files:** `engine/src/input/*` (new `form1099Ints[]` with `payer`, `interest` (box 1), `earlyWithdrawalPenalty` (2), `treasuryInterest` (3), `federalWithholding` (4), `foreignTaxPaid` (6), `taxExemptInterest` (8), `privateActivityBondInterest` (9)). Map to `/interestReports/*/writable…` (see `interest.xml`). Update `input-mapping.md`. The `hasInterestReports` answer from M1's F2 becomes derived from the list.

- [ ] Failing test: wages 200,000 plus 1099-INT box 1 = 3,000 and box 3 = 1,000 gives line 2b = 4,000. Box 8 = 500 gives line 2a = 500. AGI = 204,000.
- [ ] Explain each DF interest knockout this input fires (scope-audit's fired list), and remove only those that this milestone's rules make obsolete.

### Task 3: 1099-DIV input and lines 3a/3b/7

**Files:** Create `direct-file/backend/src/main/resources/tax/dividends.xml` (collection `/form1099Divs` with writable boxes 1a, 1b, 2a, 2b, 2d, 3, 5, 7, 11, 12, plus `payer`). Replace the stubs `/qualifiedDividends` and `/ordinaryDividends` in `income.xml` with sums. Line 7 (`/capitalGainsOrLosses`) = sum of box 2a when no Schedule D is needed (box 2b and 2d all zero, and no 1099-B, which M3b adds). Set the line 7 checkbox fact (`/capitalGainsScheduleDNotRequired`) true in that case. YAML `form1099Divs[]`.

- [ ] Failing tests:
  - Box 1a 10,000, 1b 8,000, 2a 2,000 → line 3b 10,000, line 3a 8,000, line 7 2,000. Total income includes 12,000.
  - 1b > 1a → error.
  - 2d > 0 → "not supported until M3b".

### Task 4: Qualified Dividends and Capital Gain Tax Worksheet

**Files:** Create `direct-file/backend/src/main/resources/tax/qdcgWorksheet.xml` with facts `/qdcgLine1` … `/qdcgLine25`, each `<Description>` quoting its worksheet line. Add to yearConstants: `/qdcgZeroRateMax{Single,Mfj,Mfs,Hoh}` and `/qdcgFifteenRateMax{Single,Mfj,Mfs,Hoh}`, TY2024 and TY2026.

Route line 16: rename the current `/tentativeTaxFromTaxableIncome` formula to `/ordinaryTaxOnTaxableIncome`. Add `/ordinaryTaxOnQdcgLine5`, a copy of the same tax-table-plus-schedule computation applied to worksheet line 5. Then `/tentativeTaxFromTaxableIncome` = worksheet line 25 when line 3a + line 7 > 0, else `/ordinaryTaxOnTaxableIncome`.

A test asserts the two tax computations are structurally identical except for their input, so they can't drift.

Constants. TY2026 comes from Rev. Proc. 2025-32 §4.03; TY2024 from Rev. Proc. 2023-34 §3.03 (https://www.irs.gov/pub/irs-drop/rp-23-34.pdf). The Coordinator extracted both:

| Status | TY2026 0% max | TY2026 15% max | TY2024 0% max | TY2024 15% max |
|---|---:|---:|---:|---:|
| Single | 49,450 | 545,500 | 47,025 | 518,900 |
| MFJ/QSS | 98,900 | 613,700 | 94,050 | 583,750 |
| MFS | 49,450 | 306,850 | 47,025 | 291,850 |
| HOH | 66,200 | 579,600 | 63,000 | 551,350 |

- [ ] Failing tests, TY2026 single. Expected values are hand-computed by the Coordinator from the 2026 draft worksheet; do not change them.
  - **A.** Wages 200,000, qualified = ordinary dividends 20,000. Taxable 203,900. Line 5 = 183,900, line 9 = 0, line 17 = 20,000, line 18 = 3,000, line 21 = 0. Line 22 = 17,966 + 24% × 78,200 = 36,734. Line 23 = 39,734. Line 24 = 41,024 + 32% × 2,125 = 41,704. **Line 16 = 39,734.**
  - **B.** Wages 600,000, qualified dividends 100,000. Taxable 683,900. Line 5 = 583,900, line 14 = 545,500, line 16 = 0, line 17 = 0, line 20 = 100,000, line 21 = 20,000. Line 22 = 58,448 + 35% × 327,675 = 173,134.25. Line 23 = 193,134.25. **Line 16 = 193,134.**
  - **C.** Wages 40,000, qualified dividends 5,000. Taxable 28,900. Line 5 = 23,900, line 8 = 23,900, line 9 = 5,000 (0%). Line 22 is the tax table at midpoint 23,925: 1,240 + 12% × 11,525 = 2,623. Line 24 is the tax table at 28,925: 3,223. **Line 16 = 2,623.**
  - **D.** No dividends: both M2 fixtures unchanged (5,023 and 103,134).
- [ ] ★ Candidate owner exercise (J10).

### Task 5: Foreign tax credit (de minimis) and Schedule B

**Files:** Modify `schedule3.xml` line 1, plus the yearConstants limit (`/foreignTaxCreditDeMinimisSingle` = 300; statutory under §904(j), so the description says "statutory, not indexed"). Add Schedule B required flag: interest or ordinary dividends > 1,500 (DF already has the interest side).

- [ ] Failing tests:
  - Box 7 totaling 250 reduces tax by 250 (Schedule 3 line 1 → line 20).
  - Box 7 totaling 301 → "Form 1116 not supported".
  - Ordinary dividends of 1,501 set Schedule B required.

### Task 6 (Coordinator)

Docs: ARCHITECTURE teaching section on the worksheet; DECISIONS J11 and any tax entries; PR.
