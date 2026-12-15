# M14 OpenTaxSolver Differential Harness (TY2025) — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Take one scenario YAML, produce our engine's results and OpenTaxSolver's results for TY2025, and compare them line by line. Every mismatch gets explained, with a citation saying which side is wrong, before anything changes. This is P4 of the design, run against OTS 2025 because OTS 2026 is not out yet.

**Architecture:** `engine/ots/` holds:
- `toOts.ts`: our `ReturnInput` → OTS text input files (US_1040, Form_8959, Form_8960, Form_8995, HSA_Form_8889, Form_2210).
- `runOts.ts`: runs the locally built OTS solvers in a temp directory and collects `*_out.txt`.
- `parseOts.ts`: parses `Lxx = value` lines into a map.
- `compare.ts`: a mapping table (OTS form/line → engine fact path) and a tolerance of ±$1 per line.

The CLI is `npx tsx src/cli.ts ots-diff <scenario.yaml>`. It prints a table of matched, mismatched and unmapped lines, and exits 1 on any mismatch beyond tolerance.

OTS binaries are built from source by the Coordinator into `vendor-ots/ots-2025/built/` (gitignored; J15), and their path is taken from env `OTS_BIN_DIR`. Tests that need OTS skip with a clear message when it is absent, so CI without OTS still passes.

## OTS facts that shape the harness

Read the templates in `vendor-ots/ots-2025/OpenTaxSolver2025_23.07_linux64/tax_form_files/*/` (read-only).

- OTS input is plain text: one `LABEL value ;` per line, with `{comments}`. Lists such as `L2b` take several values, each terminated by `;`. Capital gains use `CapGains-A/D` etc. as rows of `price  date  cost  date  description`; see `US_1040_example.txt`.
- **The 1040 solver takes surtaxes and special-rate gains as inputs:** `S2_11` (8959 result), `S2_12` (8960 result), `Collectibles`, `D19` (unrecaptured §1250), and the AMT add-ons `AMTws2g` etc.

  So the run order is:
  1. a 1040 pass, to get AGI and income lines;
  2. Forms 8959, 8960, 8995 and 8889, fed from our inputs and that pass;
  3. the 1040 again, with their results.

  Form 2210 runs last.
- **Oracle limits to record in the report.**
  - Where OTS only receives a figure we computed (collectibles gain, §1250 gain, 2g), the comparison checks the downstream math, not that figure.
  - OTS has no Form 6251 file. Its 1040 solver computes AMT internally from the `AMTws*` entries; compare total AMT (Schedule 2 line 1/2).
  - CA 540 comes later (P3).

## Scenarios (TY2025 single; synthetic; commit under `engine/fixtures/ots/`)

About ten, stressing the owner's situation:
1. 60k W-2 baseline.
2. 400k W-2 (Additional Medicare Tax).
3. RSU sale with $0 reported basis (code B), plus an ESPP disqualifying sale.
4. Wash sale (code W) and short-term gold ETF lots (code C, short term).
5. Long-term collectibles plus qualified dividends (Schedule D Tax Worksheet).
6. REIT dividends (§199A) and Treasury interest.
7. NIIT: 180k wages plus a 50k long-term gain.
8. SALT phase-down: 600k wages, itemizing.
9. Charitable: appreciated stock to a DAF over 30% of AGI (carryover). TY2025 has no 0.5% floor.
10. HSA with box 12 W plus a personal contribution.
11. Private activity bond interest triggering AMT.
12. Form 2210 with dated estimated payments.

## Tasks

### Task 1: Converter, runner, parser, comparer (one scenario end to end)

Start with scenario 1. Acceptance: `ots-diff` on scenario 1 reports every mapped line within tolerance.

Include a unit test of `parseOts` on a checked-in sample OTS output, generated from a synthetic input.

### Task 2: All scenarios

For each scenario, run `ots-diff`. **Do not change engine rules to make a mismatch go away.** Record each mismatch in `docs/audits/m14-ots-diff.md` with:
- the line;
- both values;
- the likely cause;
- the evidence (source citation).

Then stop and hand off. The Coordinator decides which side is wrong.

### Task 3 (Coordinator)

Adjudicate mismatches with citations, fix whichever side is wrong (engine via plan, or note an OTS bug), DECISIONS, PR.
