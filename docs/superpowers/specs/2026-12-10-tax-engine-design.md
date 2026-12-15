# Personal tax engine on the Direct File fact graph: design

Status: approved by owner 2026-12-10 (decisions D1–D10 in
[../../DECISIONS.md](../../DECISIONS.md)).

## Intent

Build a headless engine that computes a TY2026 federal Form 1040 and
California Form 540 for one filer, as an independent check on the
software used to e-file. It starts from IRS Direct File's fact graph
(TY2024, archived) and is cross-checked against OpenTaxSolver (OTS).

The owner's priorities, in order:

1. Understand and own the code.
2. Get correct numbers for their situation.
3. Verify independently against OTS.

## Goals

- Federal: Form 1040 with Schedules 1–3, A, B, D, plus Forms 8949, 8959,
  8960, 8995, 8889, 6251, 2210, 1116 (or the de minimis foreign tax credit
  election), and 8283 as output. Synthetic-only support for 1099-R split
  rollovers and 1099-Q/5329.
- California: Form 540 with Schedule CA, Schedule D (540), Schedule P (AMT)
  if triggered, MHST, exemption credit phaseout, CA itemized deductions,
  540-ES safe harbor.
- Year-to-year carryover files.
- A differential harness against OTS, with about 10 committed synthetic
  scenarios.
- Line-by-line worksheets traced to source documents and fact
  derivations (private output only).

## Non-goals

- E-filing, MeF XML, PDFs, UI.
- Filing statuses other than single and dependents, except where existing
  DF logic already covers them.
- Detecting wash sales from raw trades. The engine takes broker-reported
  adjustments plus manual adjustments.

## Anti-goals

- Committing any personal data to the public fork.
- Using a tax figure without a citation to irs.gov or ftb.ca.gov.
- Guessing on ambiguous tax treatment instead of asking the owner.
- Code the owner cannot follow: each form is explained in plain language
  before it is implemented.

## Constraints

- Node 20 only on the host; no Java, sbt or Docker (D1).
- Codex lanes have no network and cannot commit. Every figure reaches them
  through the assignment, with citations already in place.
- The fork is public. Fixtures are synthetic. `private/` and `vendor-ots/`
  are gitignored.
- CA conforms to the IRC as of 2025-01-01, so OBBBA changes generally do
  not flow through. Each item is verified against FTB instructions.
- If TY2026 CA figures are unpublished, stop and report rather than reuse
  2025.

## Approaches considered

Runtime: Node on the committed engine (chosen), JVM-first, or a custom
evaluator. Layout: `engine/` at the root (chosen), prune-first, or copied
XML. Input: form-shaped YAML (chosen), raw persister JSON, or TypeScript
builders. Rationale for each choice is in DECISIONS.md D1–D6.

## Roadmap

Each milestone gets its own detailed plan in `docs/superpowers/plans/`
when it starts. Each step covers one form or concept. Each form step opens
with a plain-language explanation and its IRS/FTB source. Steps marked ★
are candidates for the owner to implement against pre-written tests (ask
first).

| # | Milestone | Acceptance |
|---|---|---|
| M0 | Orientation docs: ARCHITECTURE, DECISIONS, this design | Owner review |
| M1 | Walking skeleton: baseline DF tests; `engine/` CLI loads XML and a scenario and prints AGI, taxable income and total tax; explanation trace; YAML input for one W-2; scope audit of a $400k synthetic return | Matches DF golden values; audit report lists every stub, knockout and hard-coded value on the path |
| M2 | Constants: inventory; ★ move brackets into named facts (no behavior change); tax-year selection; TY2025 and TY2026 values cited to Rev. Proc. 2024-40 and 2025-32 | Existing tests green; hand-checked bracket tests per year; literal lint passes |
| M3 | Investment income: 1099-INT detail (Treasury, tax-exempt); 1099-DIV (incl. 199A, foreign tax, §1250); 1099-B lots and 8949 categories with codes B/W/E; Schedule D netting and the $3,000 loss limit; ★ QDCG worksheet; Schedule D tax worksheet (28%, unrecaptured §1250); foreign tax credit | IRS worksheet examples from 1040 and Schedule D instructions |
| M4 | ★ 8959; 8960 | Form instructions examples |
| M5 | 8995 (REIT dividends only) | Form instructions |
| M6 | Schedule A: ★ SALT with OBBBA cap and phaseout; mortgage interest; charitable (cash vs appreciated property, AGI limits, DAF, 0.5% floor, carryforwards); OBBBA 2/37 limit; standard vs itemized; 8283 output | Pub 526 and Schedule A instructions examples |
| M7 | 8889 TY2026 limits; Schedule 1-A guard (error for age 65+ or tip/overtime/car-loan inputs, T1) | Pub 969 examples |
| M8 | 6251 AMT | Form 6251 instructions |
| M9 | Dated estimated payments; 2210 safe harbor | 2210 instructions |
| M10 | 1099-R split rollover (Notice 2014-54); 1099-Q and 5329 | Synthetic tests |
| M11 | Carryover-out design and emission | Round trip TY2026 → TY2027 input |
| P3 | California: design doc first, then Schedule CA, rate schedule, ★ exemption credit, ★ MHST, CA itemized, CA Schedule D, Schedule P, 540-ES | FTB instructions examples; blocked if TY2026 FTB figures unpublished |
| P4 | OTS harness: YAML → OTS input, output parser, line diff with a ±$1 tolerance policy; about 10 synthetic scenarios | Runs first against OTS TY2025 with TY2025 constants; TY2026 when OTS ships (expected late January 2027) |
| P5 | Owner's documents in `private/` | Owner interview items answered |
| P6 | Traced worksheets, rates, safe-harbor status, reconciliation checklist, open-questions list | Owner review |

## Findings that shape later milestones

From M1's scope audit (`docs/audits/m1-scope-audit.md`):

- **M4:** `/knockoutMedicareWages` fires above $200,000 of Medicare wages,
  and `/totalTax` omits Additional Medicare Tax without any warning. The
  8959 step must add the tax to Schedule 2. It must also add the W-2 box 6
  excess withholding credit to payments.
- **M3:** `/qualifiedDividends`, `/ordinaryDividends` and
  `/capitalGainsOrLosses` are `$0` stubs (`income.xml:486-697`). No fact
  reads `/qualifiedDividends`, and line 16 tax uses only the ordinary
  schedule. Filling in the stubs alone would change nothing, so M3 must
  add the Qualified Dividends and Capital Gain Tax Worksheet and route
  line 16 through it. M3 also fixes per-W-2 rounding (DECISIONS.md T2).
- **Knockouts:** M1's audit listed only knockouts that evaluated true. The
  M1 review found 52 more that were incomplete and unlisted, and checks
  the name pattern missed. The fixed audit and `eval` now warn on fired
  and unresolved knockouts. Each milestone removes the knockouts its new
  rules make obsolete.
- **M6:** `/wantsStandardDeduction` is `True`, inside `/totalTax`'s
  dependencies.
- **Not affected:** precision. `Multiply` with fractions is exact; see
  ARCHITECTURE.md.
- **Leave alone:** credits outside this filer's situation (EITC, CTC,
  CDCC, PTC, saver's, elderly) stay in the graph and evaluate to zero.
  Their constants still need TY2026 values only if they can affect this
  filer, which M2's inventory settles.

## Risks

- Hidden DF scope assumptions (stubs, knockouts, the two-filer setup) can
  give quietly wrong numbers. M1's scope audit exists to find them.
- `Rational` to `Dollar` conversion goes through a 32-bit float
  (`Dollar.scala:57`). If a rule hits it with large amounts, the fix needs
  the JVM toolchain (D1).
- The committed `main.js` cannot be checked against the Scala source
  without a JVM.
- Final TY2026 forms and instructions arrive December to January. Check
  each one before its step.
- OTS TY2026 is not yet released, and early OTS releases are betas. A
  mismatch is investigated on both sides.
- Gold and silver grantor-trust ETFs: the 1099-B may not flag collectibles,
  and the trust's monthly metal sales appear only on its annual statement.
  Plan for a per-lot collectible flag and an approximation the owner
  approves.

## Left to the builder

File layout inside `engine/`, test organization, CLI flag names, report
formats. Choices go in DECISIONS.md as agent judgment calls.
