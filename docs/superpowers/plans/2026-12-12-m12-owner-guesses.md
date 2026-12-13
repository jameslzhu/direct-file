# M12 Owner Guesses for T12 and T13 (Provisional, with Warnings) — Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the T13 error and the T12 silence with the owner's provisional guesses. Each prints an "unconfirmed behavior" warning, to be revisited when the final 2026 IRS publications appear.

### Task 1: T13, floor applies again to carryovers

In TY2026+ (floor years), allow charitable carryovers in.

- A carryover deducted this year counts in its category's allowed amount, so the 0.5% floor reduces it in the statutory order: (D), (C), (B), (E), (A), (G). For this filer: capital gain 30% first, then other 50%, then cash 60%.
- Floor-disallowed carryover amounts follow T10: carried only if the year has an AGI-limit excess in any category, and then into their own category.
- The carryover keeps its original contribution year for expiry.
- `eval` (and `carryover`) warn: "unconfirmed behavior (T13): the 0.5% floor was applied to charitable carryovers; revisit when the 2026 Pub 526 is published".
- Standard-deduction carryover years still error.

Test (TY2026 single; Coordinator hand calculation):
- **Inputs.** Wages 300,000; W-2 box 17 30,000; real estate taxes 20,000 (SALT 40,400). `carryoverIn` from 2025: capitalGain30 31,500 (contributionYear 2025). No current gifts.
- **Limit.** Smaller of 90,000 and 150,000, so the full 31,500 is allowed.
- **Floor.** 1,500 removed from (C), deduction **30,000**. No category exceeds its limit, so the 1,500 is lost and nothing carries.
- **Result.** Itemized 70,400. Taxable 229,600. Tax = 41,024 + 32% × 27,825 = 49,928. Additional Medicare 900. **Total tax 50,828.** Warning printed.

### Task 2: T12, AMT switches off the §68 itemized cut

Form 6251 line 3 (other adjustments) = −(the Schedule A Itemized Deduction Worksheet line 8 reduction) when itemizing, else 0. `eval` warns when it is nonzero: "unconfirmed behavior (T12): AMT adds back the 5.4% itemized cut (§56(b)(1)(F)); revisit when the final 2026 Form 6251 instructions are published".

Test (TY2026 single; Coordinator hand calculation):
- **Inputs.** Wages 800,000; W-2 box 17 30,000; real estate taxes 20,000 (SALT 50,000, phased down to 10,000); cash gift to a public charity 20,000 (floor 4,000, so 16,000); 1099-DIV box 12 = box 13 = 300,000.
- **Itemized Deduction Worksheet.** Line 1 = 26,000; line 6 = 159,400; line 7 = 26,000; line 8 = **1,404**. Itemized deductions 24,596.
- **Regular tax.** Taxable income 775,404. Line 16 = 192,979.25 + 37% × 134,804 = 242,856.73, rounded to **242,857**.
- **Form 6251.**
  - Line 1b = 775,404; 2a = 10,000; 2g = 300,000; line 3 = **−1,404**; line 4 = **1,084,000**.
  - Exemption 0. Line 6 = 1,084,000. Line 7 = 1,084,000 × 28% − 4,890 = **298,630**.
  - Line 10 = 242,857. **AMT = 55,773.** Without the add-back it would be 56,166.
- **Result.** Total tax = 242,857 + 55,773 + Additional Medicare 5,400 = **304,030**. Warning printed.
