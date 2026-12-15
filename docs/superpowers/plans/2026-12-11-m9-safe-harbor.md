# M9 Estimated Tax Safe Harbor (Form 2210) — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tell the filer whether their 2026 federal withholding and estimated payments met the underpayment safe harbor, quarter by quarter, and by how much each installment fell short. Computing the penalty in dollars is out of scope (see below).

**Architecture:** A new module `form2210.xml` implements:
- Part I, lines 1–9;
- Part III Section A (regular method), lines 10–18, for the four installments.

YAML adds dated federal estimated payments, and `carryoverIn.priorYearTax` and `carryoverIn.priorYearAgi`. DF's single `/estimatedPayments` total becomes the sum of the dated payments.

## What it computes (plain language)

You must pay most of your tax during the year, through withholding or quarterly estimates, or owe a penalty. You're safe if you paid at least the smaller of:
- 90% of this year's tax, or
- 100% of last year's tax (110% if last year's AGI was over $150,000).

The required amount is split into four installments, due April 15, June 15, September 15 and January 15. Withholding counts as paid evenly across the quarters, unless you elect actual dates (out of scope).

**What counts:**
- **Line 4 (tax):** tax after credits plus other taxes, including Additional Medicare Tax and NIIT, minus refundable credits.
- **Line 6 (withholding):** W-2 box 2, 1099 withholding, and Form 8959's extra Medicare withholding.

**Penalty in dollars: out of scope for now.** It needs the IRS's quarterly underpayment interest rates for 2026 (some not yet published) and day counts. The engine reports per-installment underpayments and whether a penalty applies. P6 can compute the dollar amount once the rates are known.

Sources:
- 2026 draft Form 2210 (https://www.irs.gov/pub/irs-dft/f2210--dft.pdf).
- The local i2210 text contains the TY2025 instructions, which use 2024 as the prior year. For TY2026, the 110% rule uses TY2025 AGI. [IRS Instructions for Form 2210](https://www.irs.gov/instructions/i2210)
- IRC §6654(d)(1).

## Global Constraints

As before. The $150,000 threshold ($75,000 MFS), 110%, 90% and the $1,000 minimum are statutory, under §6654(d)(1) and (e)(1).

## Review Focus

1. **Tax minus withholding under $1,000.** No penalty; stop at line 7.
2. **Prior-year tax of 0** (§6654(e)(2): no prior-year liability means no penalty) → required annual payment 0.
3. **An estimated payment dated after an installment due date** counts toward the next installment.
4. **Overpayment in one quarter** carries into the next (lines 12 and 18).
5. **No `carryoverIn` given.** Error "prior-year tax and AGI required for Form 2210"; never assume.

### Task 1: Inputs and Part I

YAML:
- `federalEstimatedPayments[]`: `date`, `amount`. A January 15, 2027 payment counts for TY2026's fourth installment.
- `carryoverIn.priorYearTax` (2025 Form 1040 line 24 minus refundable credits, per the i2210 line 8 definition)
- `carryoverIn.priorYearAgi`

Tests (TY2026 single; Coordinator hand calculations; STOP if the engine disagrees):
- **S1.** $400k W-2 fixture (box 2 90,000, box 6 7,600); no estimated payments; priorYearTax 100,000; priorYearAgi 380,000.
  - Line 4 = 104,934. Line 5 = 94,440.60. Line 6 = 91,800. Line 7 = 13,134. Line 8 = 110,000. Line 9 = 94,440.60.
  - Installments 23,610.15 each. Withholding 22,950 per quarter.
  - Line 17 underpayment, cumulative because each quarter's shortfall carries into the next via line 14: Q1 660.15, Q2 1,320.30, Q3 1,980.45, Q4 2,640.60 → `/form2210PenaltyApplies` true.
- **S2.** S1 plus a 3,000 estimated payment on 2026-04-15.
  - Quarterly overpayments: 2,339.85 → 1,679.70 → 1,019.55 → 359.40.
  - No underpayment. Safe harbor met.
- **S3.** S1 with priorYearTax 80,000 → line 8 = 88,000, line 9 = 88,000, installments 22,000. Withholding alone meets it.
- **S4.** priorYearAgi 150,000 (not over) with priorYearTax 100,000 → line 8 = 100,000.
- **S5.** Line 7 < 1,000 → no penalty, and Part III isn't needed.

### Task 2 (Coordinator)

ARCHITECTURE, DECISIONS (penalty dollars deferred; withholding treated as evenly paid), PR.
