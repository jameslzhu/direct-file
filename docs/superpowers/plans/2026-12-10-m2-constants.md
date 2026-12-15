# M2 Tax-Year Constants Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give every tax-year figure on this filer's path a name and a citation, and let one set of rules compute TY2024 or TY2026 depending on the return's `taxYear`.

**Architecture:** A new module `tax/yearConstants.xml` holds named TY2024 figures, so DF's own tests keep running unchanged on 2024. Rule modules reference these facts instead of literals. `engine/years/<year>/yearConstants.xml` replaces that module when a return asks for another year (DECISIONS.md J9). TY2026 figures come from Rev. Proc. 2025-32 and 2025-19.

**Tech Stack:** as M1.

**Spec:** [../specs/2026-12-10-tax-engine-design.md](../specs/2026-12-10-tax-engine-design.md) (M2 row); D4 in [../../DECISIONS.md](../../DECISIONS.md).

## Global Constraints

- TY2024 behavior must not change. DF's baseline (in `direct-file/df-client/df-client-app`, the five suites listed in DECISIONS.md J7) stays at 173 pass, with the same 20 HSA failures. The engine suite stays green.
- Each fact in a year-constants file states its source in `<Description>`: the document, section or table, and URL.
- TY2024 sources: Rev. Proc. 2023-34 (https://www.irs.gov/pub/irs-drop/rp-23-34.pdf). Use the values DF already has; this milestone only renames them.
- TY2026 sources: Rev. Proc. 2025-32 (https://www.irs.gov/pub/irs-drop/rp-25-32.pdf) and Rev. Proc. 2025-19 (https://www.irs.gov/pub/irs-drop/rp-25-19.pdf). Use only the figures listed in Task 4.
- Changes to DF modules are limited to replacing a literal with `<Dependency module="yearConstants" .../>`. The fact's formula shape stays the same.

## Review Focus

1. **A return gives a year with no constants (e.g. `taxYear: 2025`).** Expect a clear error listing supported years (2024, 2026), not a silent fallback to 2024. Test in Task 2.
2. **An overlay file defines a fact the base module lacks, or misses one it has.** Expect loading to fail and name the fact, so a TY2026 file can't silently fall back to a TY2024 value. Test in Task 2.
3. **Bracket boundaries.** Expect exact values at each ceiling and one dollar above it, for single, in both years. Test in Task 4.
4. **Incomes under $100,000 use the tax-table midpoint; at $100,000 and above, the exact schedule applies.** Expect TY2026 to keep that rule. Test in Task 4 at 99,999 and 100,000.
5. **A literal reintroduced into a refactored module.** Expect the lint test to fail and name the file and line. Test in Task 3.

---

### Task 1: Constants inventory

**Files:**
- Create: `engine/scripts/constants-inventory.ts`, `docs/audits/m2-constants-inventory.md` (generated)
- Test: `engine/test/constants-inventory.test.ts`

**Interfaces:**
- Consumes: M1's XML parsing and the closure walk in `scripts/scope-audit.ts`. Factor the shared walk into `engine/src/closure.ts` (`dependencyClosure(xmlDir: string, roots: string[]): Set<string>`), and update scope-audit to use it.
- Produces: `npx tsx scripts/constants-inventory.ts > ../docs/audits/m2-constants-inventory.md`. One row per non-zero `Dollar`, `Rational` or `Int` literal, and per `Day` literal, in `tax/*.xml`: file:line, enclosing fact path, value, whether the fact is in the `/totalTax` closure, and a category (`rate-schedule`, `standard-deduction`, `hsa`, `payroll`, `credit`, `date`, `other`). Grouped by category.

- [ ] Write a failing test: the report contains rows for `taxCalculations.xml` with value `23200` (the TY2024 MFJ 10% ceiling), and for `standardDeduction.xml` with value `14600`, both marked in-closure.
- [ ] Implement; tests pass; generate the report.

### Task 2: Year overlay loading

**Files:**
- Modify: `engine/src/dictionary.ts`, `engine/src/input/schema.ts`, `engine/src/input/toPersister.ts` (pass the year through), `engine/src/cli.ts`
- Create: `engine/years/README.md` (one paragraph: what an overlay is, J9)
- Test: `engine/test/years.test.ts`, with a fixture overlay under `engine/test/fixtures/years/`

**Interfaces:**
- Produces: `loadDictionary(options?: { xmlDir?: string; taxYear?: number; yearsDir?: string }): FactDictionary`.
  - Default `taxYear` is 2024 (no overlay).
  - For any other year, `<yearsDir>/<year>/*.xml` replace the same-named files from `xmlDir`; a file with no counterpart is an error.
  - The tax year string goes to `DigestMetaWrapper`.
  - Before replacing, the set of fact paths in each overlay file must equal that of the base file; otherwise throw, naming the missing and extra paths.
  - `SUPPORTED_TAX_YEARS = [2024, 2026] as const`, exported.
- YAML `taxYear` accepts 2024 or 2026; anything else gives an error naming the supported years.

- [ ] Write failing tests:
  - A fixture overlay replacing a small module changes a value.
  - An overlay with an extra fact throws, naming it.
  - `taxYear: 2025` fails with a message containing `2024` and `2026`.
  - Default loading still passes all M1 tests.
- [ ] Implement; tests pass.

### Task 3: Name the TY2024 constants (no behavior change)

**Files:**
- Create: `direct-file/backend/src/main/resources/tax/yearConstants.xml`
- Modify: `taxCalculations.xml` (`/tentativeTaxFromTaxableIncome`), `standardDeduction.xml`, `constants.xml` (move `/taxYear`, `/defaultTaxDay`, the HSA limits and other year-dated facts into yearConstants; keep their paths), all under `direct-file/backend/src/main/resources/tax/`
- Test: `engine/test/year-constants-lint.test.ts`

**Interfaces:**
- Produces: in module `yearConstants`, facts exported with `<Export downstreamFacts="true" />` and `<TaxYear>2024</TaxYear>`. Naming:
  - `/ordinaryRate{Single,Mfj,Mfs,Hoh}Bracket{1..6}Ceiling`
  - `/ordinaryRate{...}Bracket{2..7}BaseTax` (base tax at the start of each bracket)
  - `/standardDeduction{Single,Mfj,Hoh}`, `/additionalStandardDeductionUnmarried`, `/additionalStandardDeductionMarried`
  - `/dependentStandardDeductionMinimum`, `/dependentStandardDeductionEarnedIncomeAddOn`
  - `/hsaSelfOnlyCoverageLimit`, `/hsaFamilyCoverageLimit` (paths unchanged, moved)

  `MFS` brackets 1–5 equal single brackets in both years. Still give them their own facts, because they differ at bracket 6.
  Rates themselves (10%, 12%…) are statutory under OBBBA §70101 and stay as literals.
- Lint: `taxCalculations.xml`'s `/tentativeTaxFromTaxableIncome` and `standardDeduction.xml` contain no `<Dollar>` literal other than `0`. The test names file and line on failure.

- [ ] Write the lint test; run it; expect FAIL.
- [ ] Refactor. ★ Candidate owner exercise: the rate-schedule refactor (J10).
- [ ] Run the engine suite and DF's five baseline suites. Expect the engine suite green and DF at 173/20 exactly. Also run DF's `src/fact-dictionary/*.test.ts`, which checks module dependencies and path naming; it must pass.

### Task 4: TY2026 constants

**Files:**
- Create: `engine/years/2026/yearConstants.xml`, `engine/fixtures/synthetic/single-w2-60k-ty2026.yaml`, `engine/fixtures/synthetic/single-w2-400k-ty2026.yaml`
- Test: `engine/test/ty2026.test.ts`

Figures, each with its citation (Rev. Proc. 2025-32 unless noted):

| Fact | Value | Source |
|---|---:|---|
| `/taxYear` | 2026 | — |
| Single ceilings 1–6 | 12,400; 50,400; 105,700; 201,775; 256,225; 640,600 | §4.01 Table 3 |
| Single base tax 2–7 | 1,240; 5,800; 17,966; 41,024; 58,448; 192,979.25 | §4.01 Table 3 |
| MFJ ceilings | 24,800; 100,800; 211,400; 403,550; 512,450; 768,700 | §4.01 Table 1 |
| MFJ base tax | 2,480; 11,600; 35,932; 82,048; 116,896; 206,583.50 | §4.01 Table 1 |
| HOH ceilings | 17,700; 67,450; 105,700; 201,750; 256,200; 640,600 | §4.01 Table 2 |
| HOH base tax | 1,770; 7,740; 16,155; 39,207; 56,631; 191,171 | §4.01 Table 2 |
| MFS ceilings | 12,400; 50,400; 105,700; 201,775; 256,225; 384,350 | §4.01 Table 4 |
| MFS base tax | 1,240; 5,800; 17,966; 41,024; 58,448; 103,291.75 | §4.01 Table 4 |
| Standard deduction single / MFJ / HOH | 16,100 / 32,200 / 24,150 | §4.14(1) |
| Additional (aged or blind) unmarried / married | 2,050 / 1,650 | §4.14(3) |
| Dependent minimum / add-on | 1,350 / 450 | §4.14(2) |
| HSA self-only / family | 4,400 / 8,750 | Rev. Proc. 2025-19 §2(1) |

Year-dated facts with no TY2026 source yet, such as filing deadlines and DF's resubmission dates: use the statutory due date April 15, 2027 (IRC §6072(a)). Mark `<Description>` "statutory; confirm against the 2026 Form 1040 instructions when published".

Any other moved fact without a TY2026 source: keep the TY2024 value, and add to `<Description>` the exact text `STALE: TY2024 value, no TY2026 source yet`. The inventory report lists every STALE fact.

- [ ] Write failing tests, single filer. Expected values are hand-computed from Table 3, and the tax table applies under $100,000.
  - `single-w2-60k-ty2026.yaml`: taxable income 43,900 (60,000 − 16,100). Table midpoint 43,925. Tax 1,240 + 12% × 31,525 = **5,023.00**.
  - `single-w2-400k-ty2026.yaml`: taxable income 383,900. Tax 58,448 + 35% × 127,675 = 103,134.25 → **103,134.00**.
  - Taxable income exactly 50,400. DF's midpoint is floor-to-$50 plus $25 (`/roundedTaxableIncome`), so the row is 50,400–50,450 and the midpoint is 50,425. That is in the 22% bracket: 5,800 + 22% × 25 = 5,805.50, which rounds HALF_UP to **5,806.00**.
  - Taxable income 50,399 (row 50,350–50,400, midpoint 50,375): 1,240 + 12% × 37,975 = **5,797.00**.
  - Taxable income 100,000 (schedule, no midpoint): 5,800 + 22% × 49,600 = **16,712.00**.
  - Taxable income 99,999 (midpoint 99,975): 5,800 + 22% × 49,575 = 16,706.50 → **16,707.00**.
  - Taxable income 700,000: 192,979.25 + 37% × 59,400 = 214,957.25 → **214,957.00**.

  Tests may set taxable income through wages = taxable income + 16,100.
- [ ] Implement; tests pass; TY2024 tests unchanged.
- [ ] Regenerate the inventory report, now listing STALE facts.

### Task 5 (Coordinator)

- [ ] Explain the rate schedule and tax table rule in ARCHITECTURE.md's teaching section.
- [ ] Record J9 and J10 in DECISIONS.md, and add tax-treatment entry T1 on Schedule 1-A (OBBBA's new deductions).
- [ ] Push and open a PR stacked on M1.
