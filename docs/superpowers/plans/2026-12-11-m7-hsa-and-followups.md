# M7 HSA (Form 8889), Schedule 1-A Guard, and Owner Follow-ups (T8, T10) — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:**
- Compute this filer's HSA deduction and checks with TY2026 limits, on DF's existing `hsa.xml`.
- Root-cause the 20 upstream HSA test failures (J7).
- Guard against OBBBA Schedule 1-A situations (T1).
- Implement the owner's decisions on Form 8960 line 9b (T8) and on standard-deduction-year floor amounts (T10).

## What Form 8889 computes (plain language)

An HSA is a tax-advantaged account for people covered by a high-deductible health plan (HDHP).

- **Employer contributions,** including your own pre-tax payroll contributions, appear in W-2 box 12 code W. They are already left out of box 1 wages.
- **Contributions you made yourself,** outside payroll, are deducted on Schedule 1 (Form 8889 line 13).
- **The yearly limit** is $4,400 for self-only coverage or $8,750 for family (Rev. Proc. 2025-19 §2.01(1); already in yearConstants), plus $1,000 if you are 55 or older by year end (IRC §223(b)(3)).
- **Partial-year coverage:** the limit is prorated by months covered, unless the last-month rule applies.
- **Excess contributions** must be withdrawn by the filing deadline, or a 6% excise tax applies (Form 5329).
- **Distributions** (1099-SA) are tax-free when spent on qualified medical expenses. Otherwise they are income, plus a 20% additional tax unless an exception applies.

Sources:
- 2026 draft Form 8889 and instructions: https://www.irs.gov/pub/irs-dft/f8889--dft.pdf and i8889--dft.pdf (the Coordinator verifies citations)
- Pub 969 (https://www.irs.gov/pub/irs-pdf/p969.pdf)

## Global Constraints

As before: DF baseline 173/20 (may improve if Task 1 fixes a rule; report exact counts), DF dictionary checks all-pass, strict YAML, exact rounding, totals rounded once.

## Review Focus

1. **Box 12 code W already at the limit, plus a personal contribution.** The personal amount is excess, with no extra deduction.
2. **Age 55 at the year-end boundary.**
3. **Months of coverage less than 12** (proration).
4. **A distribution with no qualified expenses.** It must never be silently tax-free.
5. **No HSA at all.** Every earlier result is unchanged.

### Task 1: Root-cause the 20 upstream HSA failures (superpowers:systematic-debugging)

DF's `hsa.test.ts` has 20 failures, all in MFJ age-55 catch-up cases. The $1,000 addition computes as $0.

- Find the root cause with evidence.
- If it is a rule defect that can also affect a single filer aged 55+, fix it in the XML and report which DF tests now pass.
- If it is a test-data defect, such as the test's dates against `Today` or the tax year, report it and do not edit DF tests.
- Either way, add an engine test: single filer born 1970-06-01 (55+ in 2026), self-only full year, limit **5,400**.

### Task 2: HSA inputs and Form 8889 for a single filer

YAML:

```yaml
hsa:
  coverage: selfOnly | family
  monthsCovered: 1-12
  personalContributions: 0
  distributions:
    - { gross, qualifiedExpenses, code }
```

- Employer and payroll contributions come from `w2s[].box12W`.
- Map these to DF's facts (`/filers/*/hsaHdhpCoverageStatus`, `/hsaDistributions/*`, and so on; see `hsa.xml` writables).
- The last-month rule and testing period are out of scope. `monthsCovered < 12` prorates.

Errors:
- Distributions where qualified expenses are less than gross: "nonqualified HSA distributions not supported". The 20% tax isn't modeled yet.
- Contributions above the limit: "excess HSA contributions: withdraw before the deadline; Form 5329 not supported".

Tests (TY2026 single):
- **H1.** Wages 200,000; box 12 W 4,400; self-only 12 months → deduction 0. Total tax equals the M6 W-2-only result for 200,000 wages.
- **H2.** Box 12 W 3,000 + personal 1,400 → Form 8889 line 13 = 1,400. AGI is 1,400 lower.
- **H3.** Box 12 W 4,400 + personal 1,000 → excess error.
- **H4.** Born 1970-06-01, box 12 W 5,400 → limit 5,400, no error.
- **H5.** Self-only, 6 months, personal 2,200 → limit 2,200, deduction 2,200. Personal 2,201 → excess error.
- **H6.** Distribution gross 1,000, qualified 1,000 → income unchanged. Qualified 900 → error.

### Task 3: Schedule 1-A guard (T1)

- **Age.** If the filer is 65 or older at year end, error "Schedule 1-A (OBBBA senior deduction) not supported yet". For 2026 that means born before January 2, 1962, per the 2026 draft 1040 instructions.
- **Inputs.** Add optional YAML fields `qualifiedTips`, `qualifiedOvertime` and `carLoanInterest` (top level). Each errors with "Schedule 1-A not supported yet" when greater than 0.

Tests:
- Born 1962-01-01 → error.
- Born 1962-01-02 → fine.
- Each field at 1 → error.

### Task 4: Form 8960 line 9b, ratio method with override (T8)

When itemizing:
- State income tax deducted = round(Schedule A line 5e × line 5a ÷ line 5d).
- Line 9b = round(that × Form 8960 line 8 ÷ AGI), floored at 0. Use exact rounding (form8960.xml pattern).
- 0 when not itemizing, or when line 8 ≤ 0.
- YAML `form8960Line9bOverride` replaces the computed value.
- Output shows both the computed value and the method.

Tests (TY2026 single; Coordinator hand calculation; STOP if the engine disagrees):
- **N1.** Wages 300,000; 1099-INT interest 50,000; W-2 box 17 30,000; real estate taxes 20,000.
  - Line 5d = 50,000; 5e = 40,400; state income tax deducted = 24,240.
  - Line 9b = 24,240 × 50,000 / 350,000 = 3,462.86 → **3,463**.
  - Line 12 = 46,537. NIIT = 3.8% × 46,537 = 1,768.41 → **1,768** (it was 1,900).
- **N2.** Override 2,000 → line 9b 2,000, NIIT = 3.8% × 48,000 = **1,824**.
- **N3.** Standard deduction path → line 9b 0.

### Task 5: Standard-deduction-year floor amounts are lost (T10)

When the standard deduction is taken, floor-disallowed amounts are not added to any carryover. AGI-limit excesses still carry. The `eval` warning stays.

- Test: wages 30,000; long-term stock FMV 20,000 to a DAF.
  - Line 30 = 9,000; line 31 = 11,000; floor 150.
  - The standard deduction wins, so carryover (C) = **11,000** (was 11,150).

### Task 6 (Coordinator)

ARCHITECTURE teaching (HSA, line 9b), DECISIONS updates, PR.
