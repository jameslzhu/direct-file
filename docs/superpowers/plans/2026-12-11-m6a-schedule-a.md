# M6a Schedule A: SALT, Mortgage Interest, Simple Charity, the 37% Limit and Line 12f — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Itemize when it beats the standard deduction, using 2026 rules: the OBBBA SALT cap and phase-down, mortgage interest, cash gifts to public charities with the 0.5% floor, the 5.4% itemized limit in the 37% bracket, and the non-itemizer charitable deduction (Form 1040 line 12f).

**Architecture:**
- New module `scheduleA.xml` implements Schedule A lines 5a–18 for these items, the 2026 SALT Limitation Worksheet, the Charitable Contribution Limitation Worksheet (line 15), and the Itemized Deduction Worksheet (line 18).
- `/standardOrItemizedDeductions` takes the larger of itemized and standard, replacing DF's hard-coded `/wantsStandardDeduction`.
- Line 12f is a new fact used only when the standard deduction wins. It feeds `/deductionsOtherThanQbi` (M5).
- M6b extends charitable giving: appreciated property, AGI percentage limits, DAFs, carryforwards and Form 8283.

## What it computes (plain language)

- **SALT** (lines 5a–5e). State income tax actually paid in 2026 counts: W-2 box 17 withholding, state estimated payments made in 2026, and any prior-year balance paid in 2026. So do real estate tax and personal property tax. (CA vehicle license fee is entered by the user.)

  The total is capped at $40,400. Above $505,000 of modified AGI, the cap falls by 30% of the excess, but never below $10,000. This comes from the 2026 SALT Limitation Worksheet in the draft Schedule A instructions.

  The sales-tax election is out of scope, and so is everything else: medical expenses, investment interest, casualty losses and other deductions.
- **Mortgage interest** (line 8a): Form 1098 box 1 plus box 6 points. It is deductible in full only if acquisition debt is at most $750,000, or $1,000,000 for loans taken out before 12/16/2017. Otherwise Pub 936's worksheet applies, and the engine errors with "not supported".
- **Charity in M6a**: cash to public charities only, including DAF sponsors. These are subject to the 60%-of-AGI limit; error if exceeded. The 0.5%-of-AGI floor comes from the Charitable Contribution Limitation Worksheet, line 15: lines 11 + 12 + 14 minus 0.5% of AGI.

  Noncash gifts and carryforwards come in M6b. Until then, YAML rejects them.
- **Itemized limit for the 37% bracket** (line 18 worksheet): when AGI minus the QBI deduction (13a) and the Schedule 1-A deduction (13b) exceeds $640,600 (single, 2026), total itemized deductions drop by 5.4% of the smaller of the itemized total and that excess.
- **Line 12f** (non-itemizers only): cash gifts to qualifying charities, up to $1,000 single. It excludes DAFs, §509(a)(3) organizations, noncash gifts and carryforwards (2026 draft 1040 instructions, line 12f).

Sources, saved locally in `private/sources/irs/`:
- 2026 draft Schedule A: https://www.irs.gov/pub/irs-dft/f1040sa--dft.pdf
- 2026 draft Schedule A instructions: https://www.irs.gov/pub/irs-dft/i1040sca--dft.pdf. SALT worksheet near text line 649; Charitable Limitation Worksheet ~1029; Itemized Deduction Worksheet ~1141.
- 2026 draft 1040 instructions, line 12f.

Constants (TY2026; cite the draft instructions): SALT cap 40,400 (MFS 20,200); phase-down threshold 505,000 (MFS 252,500); floor 10,000 (MFS 5,000); 30% rate; 0.5% charitable floor; 37% threshold = the bracket 7 floor already in yearConstants (`/ordinaryRate*Bracket6Ceiling`); 5.4%; line 12f max 1,000 (MFJ 2,000).

TY2024 has no OBBBA SALT, floor or limit rules: cap 10,000, no phase-down, no 0.5% floor, no 5.4% limit, no line 12f. Encode these as yearConstants values (e.g. a phase-down threshold large enough never to apply, a floor rate of 0) and say so in their descriptions. Cite the 2024 Schedule A instructions for the $10,000 cap; the Coordinator verifies the citation.

## Global Constraints

As before: DF baseline 173/20, dictionary checks all-pass, strict YAML, exact IRS rounding for rates with more than two decimals (ARCHITECTURE "Engine"), totals rounded once (T2/T7).

## Review Focus

1. **Itemized ≈ standard.** Choose the larger; on a tie, take the standard deduction.
2. **Phase-down boundaries.** MAGI exactly $505,000 gives no reduction; the floor reaches exactly $10,000.
3. **Line 12f must never combine with itemizing.**
4. **QBI interaction.** The QBI deduction's line 11 now uses itemized deductions via `/deductionsOtherThanQbi`.
5. **NIIT line 9b** stays 0 (T8, owner decision pending).

### Task 1: Inputs and SALT

YAML:
- `w2s[].stateWithholding` (box 17)
- `stateEstimatedPayments[]` (`date`, `amount`; counted when the date falls in the tax year)
- `priorYearStateBalancePaid`
- `realEstateTaxes`
- `personalPropertyTaxes`
- `mortgages[]` (`interest` box 1, `points` box 6, `outstandingPrincipal` box 2, `originationDate` box 3)
- `charitableCash[]` (`organization`, `amount`, `type`: `public` | `daf`)

Tests (TY2026 single, SALT paid 50,000):
- AGI 300,000 → line 5e = 40,400.
- AGI 600,000 → 95,000 × 30% = 28,500, cap 11,900 → **11,900**.
- AGI 700,000 → floor **10,000**.
- AGI exactly 505,000 → 40,400.

### Task 2: Mortgage interest, charity line 15, line 18 limit, standard vs itemized, line 12f

Tests (TY2026 single; Coordinator hand calculations; STOP if the engine disagrees):
- **I1.** Wages 300,000; SALT paid 50,000; mortgage interest 20,000 (principal 600,000, originated 2020-06-01); cash to public charity 5,000.
  - Line 5e = 40,400. Line 15 = 5,000 − 1,500 = 3,500. Itemized = 63,900.
  - Taxable income = 236,100. Tax = 41,024 + 32% × 34,325 = 52,008.
  - Additional Medicare 900. **Total tax 52,908.**
- **I2, the 37% limit.** Wages 800,000; SALT paid 50,000 (phased to 10,000); mortgage 30,000; cash charity 20,000 (floor 4,000 → 16,000).
  - Line 1 = 56,000. Line 6 = 800,000 − 640,600 = 159,400. Line 7 = 56,000. Line 8 = 3,024. **Itemized = 52,976.**
  - Taxable income = 747,024. Tax = 192,979.25 + 37% × 106,424 = 232,356.13, rounded to 232,356.
  - Additional Medicare 5,400. **Total tax 237,756.**
- **N1, line 12f.** Wages 60,000; SALT paid 3,000; cash to public charity 1,500.
  - Itemized 4,500 − 300 = 4,200, so the standard deduction wins.
  - Line 12f = 1,000. Taxable income 42,900. Tax (table midpoint 42,925) = 1,240 + 12% × 30,525 = **4,903**.
- **N2.** Same as N1, but the gift goes to a DAF: line 12f = 0. Taxable income 43,900; tax **5,023** (M2 value).
- Mortgage principal 800,000 originated 2020 → error. Principal 900,000 originated 2016 → allowed (≤ 1,000,000 grandfathered).
- **TY2024.** I1 inputs at taxYear 2024 → SALT 10,000, no floor, itemized 10,000 + 20,000 + 5,000 = 35,000. Assert the itemized total only.

### Task 3 (Coordinator)

ARCHITECTURE teaching, DECISIONS, PR.
