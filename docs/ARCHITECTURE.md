# Architecture

How this fork computes a tax return, and where each piece lives. This is a
living document. Design choices and tax treatment choices are at the end;
plans and the roadmap live in the project tracker.

Paths below are relative to the repository root. `DF` means the upstream
IRS Direct File code this fork starts from (TY2024, archived).

## The idea in one paragraph

The fact graph is a spreadsheet with named cells. Some cells are
**writable**: you type values in (a W-2's box 1, filing status). The rest are
**derived**: each holds a formula over other cells (`/agi`,
`/taxableIncome`, `/totalTax`). Asking for `/totalTax` pulls on every cell
it depends on, recursively. A cell whose inputs are missing is
**incomplete** rather than wrong, so the graph always knows whether a number
is final. The formulas are written in XML, not code, so tax rules can be
read and changed without touching the engine.

## The three layers

| Layer | What it is | Where |
|---|---|---|
| Engine | Evaluates the graph: node types, completeness, collections, explanations | `direct-file/fact-graph-scala/` (Scala 3); compiled JavaScript committed at `direct-file/df-client/js-factgraph-scala/src/main.js` |
| Fact dictionary | The tax rules: every fact and its formula, one XML file per topic | `direct-file/backend/src/main/resources/tax/*.xml` (schema `FactDictionaryModule.rng`) |
| Runtime + inputs | Loads the XML, feeds in a taxpayer's writable facts, reads results | DF: the React client (`df-client/df-client-app`). This fork: `engine/` (Milestone 1) |

### Engine

Scala source in `fact-graph-scala/shared/src/main/scala/gov/irs/factgraph/`.
`compnodes/` holds the formula vocabulary, about 65 node types:

- arithmetic: `Add`, `Subtract`, `Multiply`, `Divide`, `Round`, `RoundToInt`,
  `TruncateCents`, `GreaterOf`, `LesserOf`, `StepwiseMultiply`
- logic: `Switch`/`Case`, `All`, `Any`, `Not`, comparisons
- collections: `CollectionSum`, `Filter`, `Find`, `Count`, `Maximum`,
  `Minimum`, `FirstNCollectionItems`
- references: `Dependency` (another fact), `IsComplete`

There is no node for sorting, joining two collections, or matching dates
across items. That matters for wash-sale detection, which therefore stays
outside the graph.

Money is `Dollar` (`types/Dollar.scala`): 2 decimal places, HALF_EVEN on
arithmetic; the `Round` node rounds to whole dollars HALF_UP.
`Multiply` of a `Rational` and a `Dollar` multiplies by the numerator,
then divides by the denominator (`compnodes/Multiply.scala:165-176`), and
stores the result to the cent, rounded half to even.

- **Bracket rates and 15/20/25/28% are exact.** They have at most two
  decimal places and apply to whole-dollar amounts, so nothing is lost.
- **Rates with more decimal places can double-round.** 0.9%, 1.45% and
  3.8% can produce, say, $9.495. That is first stored as $9.50, and
  `Round` then gives $10, while the IRS rule (drop amounts under 50
  cents) gives $9. Forms 8959 and 8960 (and the Schedule A charity floor)
  therefore use one pattern with three facts: the exact product, a
  candidate (the cent-rounded quotient, then `Round`), and a result that
  subtracts $1 from the candidate when the exact product is below
  (candidate − $0.50) × divisor. Cent rounding can push the candidate up
  by at most $1 and never down, so that one comparison is exact for
  nonnegative amounts. Found by the M4 review.

A separate implicit conversion from `Rational` to `Dollar` passes through
a 32-bit float (`Dollar.scala:57`). Any new rule that relies on it needs a
test with six-figure amounts.

The engine has tutorials worth reading first:
`fact-graph-scala/shared/src/main/scala/_tutorial/01_introduction.worksheet.sc`
through `05_aliases`. They need a Scala toolchain to run but read fine as
text.

### Fact dictionary

A writable fact declares its type:

```xml
<Fact path="/formW2s/*/wages">
  <Writable>
    <Dollar />
  </Writable>
</Fact>
```

A derived fact declares its formula:

```xml
<Fact path="/taxableIncome">
  <Description>Taxable income as reported on line 15 of Form 1040.</Description>
  <Derived>
    <Round>
      <GreaterOf>
        <Subtract>
          <Minuend><Dependency path="/agi" /></Minuend>
          <Subtrahends><Dependency path="/totalDeductions" /></Subtrahends>
        </Subtract>
        <Dollar>0</Dollar>
      </GreaterOf>
    </Round>
  </Derived>
</Fact>
```

Read it inside out: AGI minus total deductions, floored at zero, rounded to
whole dollars. That is Form 1040 line 15.

Other concepts:

- **Collections.** A writable `Collection` fact holds a list of items (W-2s,
  1099-Rs). Item fields use `*` in the abstract path (`/formW2s/*/wages`);
  a concrete path names one item by UUID (`/formW2s/#<uuid>/wages`).
  `CollectionSum` totals a field across items. No collection nests inside
  another.
- **Modules.** Each XML file is a module. A fact in another module is
  referenced as `<Dependency module="filingStatus" path="/isFilingStatusMFJ" />`,
  and the target must be marked `<Export downstreamFacts="true" />`.
  `df-client-app/src/fact-dictionary/verifyModuleDependencies.ts` enforces
  this.
- **Placeholders.** `<Placeholder>` gives a temporary value while a fact is
  incomplete, used by DF's UI for estimates.
- **Explanations.** `FactGraph.explainAndSolve(path)` reports which inputs
  a result depended on. Phase 6's traced worksheets build on it.

The rules carry DF's original scope. Everything beyond W-2s, simple interest,
unemployment, Social Security, HSAs, 1099-Rs and a set of credits is either
absent, stubbed to a constant, or blocked by a "knockout" fact that rejected
returns outside DF's scope. Examples: `/qualifiedDividends` is `$0`
(`income.xml:486`), `/wantsStandardDeduction` is `True`
(`taxCalculations.xml:192`), `/qualifiedBusinessIncomeDeduction` is a stub
(`taxCalculations.xml:170`).

### Where each form lives

Each form or worksheet is one module in `tax/`, built line by line from
the IRS form and its instructions. The tests hold the hand-computed
examples.

| Form or worksheet | Module |
|---|---|
| Form 1040 line 16 (tax table and rate schedule) | `taxCalculations.xml` |
| Qualified Dividends and Capital Gain Tax Worksheet | `qdcgWorksheet.xml` |
| Form 8949 and Schedule D | `capitalGains.xml` |
| Schedule D Tax Worksheet (25% and 28% rates) | `scheduleDTaxWorksheet.xml` |
| Dividends (Schedule B Part II) | `dividends.xml` |
| Form 8959 (Additional Medicare Tax) | `form8959.xml` |
| Form 8960 (NIIT) | `form8960.xml` |
| Form 8995 (QBI, REIT component) | `form8995.xml` |
| Schedule A and Pub 526 Worksheet 2 | `scheduleA.xml` |
| Form 8889 (HSA) | `hsa.xml` (DF's) |
| Form 6251 (AMT) | `form6251.xml` |
| Form 2210 (regular method) | `form2210.xml` |
| 1099-R rollovers (Notice 2014-54) | `rollovers.xml` |
| 1099-Q and Form 5329 Part II | `form1099Q.xml` |

DF's knockout facts for Additional Medicare Tax and NIIT remain but
always evaluate to false (J14).

### How the XML reaches the engine (DF's path)

1. `df-client-app/src/fact-dictionary/generate-src/xml-src` is a symlink to
   `backend/src/main/resources/tax`.
2. `readRawFacts.ts` parses every `*.xml` there with `fast-xml-parser`.
3. `processFactsToDigestWrapper.ts` turns each fact into
   `{path, writable, derived, placeholder}`.
4. `generate.ts` writes these into `generated/*.ts` (gitignored; built by
   `npm run generate-fact-dictionary`).
5. `factgraph/InterceptingFactGraph.ts:117-133` builds the graph:
   `DigestMetaWrapper(taxYear)` → `DigestNodeWrapperFactory.toNative` →
   `FactDictionaryConfig.create` → `FactDictionaryFactory.fromConfig` →
   `JSPersister.create(json)` → `GraphFactory.apply`.

Inputs are "persister JSON": `{"facts": {"/path": {"$type": "...Wrapper",
"item": ...}}}`. See `df-client-app/src/test/scenarioTests/jsonScenarios/`
for 163 examples.

### Tax-year constants (DF as shipped)

- The year itself: `df-client-app/src/constants/taxConstants.ts:4`
  (`CURRENT_TAX_YEAR = '2024'`) and `constants.xml` `/taxYear`.
- Dollar amounts and rates: about 315 literals spread through 18 modules,
  not centralized. The largest groups are the rate schedule
  (`taxCalculations.xml`, `/tentativeTaxFromTaxableIncome`), standard
  deduction (`standardDeduction.xml`), HSA limits (`constants.xml`), payroll
  thresholds (`formW2s.xml`), and credits this filer will not use (EITC,
  PTC, CDCC, saver's credit).
- `<TaxYear>2024</TaxYear>` tags mark 73 facts. They are annotations only.

Since M2, the figures on this filer's path live in the `yearConstants`
module: `tax/yearConstants.xml` for TY2024, and
`engine/years/2025/yearConstants.xml` and `engine/years/2026/yearConstants.xml`
for TY2025 and TY2026 (J9). The loader swaps in the overlay
matching the return's `taxYear`. Rules that start in 2026, such as the
0.5% charitable floor and the 5.4% itemized limit, are switched off in
earlier years by their constants (a rate of 0), not by year checks in
the rules.
Running `npx tsx scripts/constants-inventory.ts` lists the `STALE` overlay
facts (those without a TY2026 source), while year-dependent literals outside
`yearConstants` (the $300 educator expense limit, student-loan phaseouts,
the $2,000 child tax credit, and saver's credit thresholds) still use
TY2024 figures and are safe in TY2026 YAML returns only because the
schema does not support their inputs.

## This fork's runtime

```
inputs.yaml ──► engine/ (Node + TypeScript)
                 ├─ load XML from backend/src/main/resources/tax
                 ├─ map YAML → persister JSON (writable facts)
                 ├─ build graph with the committed main.js
                 └─ read results + explanations ──► reports
```

From `engine/` (built in M1):

| Command | What it does |
|---|---|
| `npx tsx src/cli.ts eval <return.yaml> /agi /totalTax` | Prints each fact's value, or `incomplete` |
| `npx tsx src/cli.ts explain <return> /taxableIncome --depth 2` | Prints the fact and its dependencies as an indented tree |
| `npx tsx src/cli.ts persist <return.yaml>` | Prints the persister JSON the YAML maps to (a debug aid; no command reads it back) |
| `npm test` | Runs the engine's vitest suite |

Code map:

- `src/dictionary.ts`: loads the XML (`loadDictionary`), records each fact's
  dependencies.
- `src/graph.ts`: builds a graph from persister facts (`buildGraph`) and
  reads results (`readFact`).
- `src/explain.ts`: dependency trees. It walks the static `Dependency`
  paths from the XML, so a tree can show `Switch` branches that were not
  taken.
- `src/input/`: YAML schema and mapping to facts. See
  `engine/input-mapping.md` for each field's fact path and form line.
- `scripts/constants-inventory.ts`: lists literals in the XML and the
  stale facts in each year overlay.

A DF quirk: every return carries two filer items, primary and secondary
(J8), because some rules read the secondary filer's wages
even for single filers.

- `engine/` is a standalone package at the repository root with its own
  small dependency set (no React). It reads the XML in place.
- California rules join the same dictionary under a `/ca/` path prefix,
  reading federal facts through module exports.
- Year-to-year state (carryforwards, basis) moves through explicit
  `carryover-in.yaml` and `carryover-out.yaml` files.
- Personal inputs and outputs live only in `private/` (gitignored).

## Tests

- DF's fact-dictionary tests: vitest in `direct-file/df-client/df-client-app`
  (`src/test/factDictionaryTests/*.test.ts`, scenario tests in
  `src/test/scenarioTests/`). `src/test/setupFactGraph.ts` silently adds a
  two-filer collection, an email and a TIN to every test graph.
- Engine unit tests: `fact-graph-scala/shared/src/test` (about 100 specs;
  need sbt and Java 21, not installed here).
- This fork's tests: vitest in `engine/` (Milestone 1).

## What a headless engine can ignore

UI, flow and locales in `df-client`; the Java backend services; `submit`,
`status`, `state-api`, `email-service` (e-file and state handoff); and,
inside the XML, `flow.xml`, `copy.xml`, `signing.xml`, `paymentMethod.xml`,
`refundPrefs.xml`. These stay in the tree until a separate pruning change,
because DF's dependency checks still load them.

## Design choices

Judgment calls about how the engine is built. Code comments cite these IDs.

### D1. Headless Node with the committed engine build

`engine/` runs the committed `js-factgraph-scala/src/main.js` under Node 20.
Java 21 and sbt are needed only to rebuild `main.js` after an engine change.
Rejected: JVM-first (large toolchain) and a custom evaluator (loses the graph).

### D2. Monorepo with `engine/` at the root

The tax XML stays in `direct-file/backend/src/main/resources/tax/` and is
read in place, so diffs against upstream stay readable.

### D3. Form-shaped YAML inputs

Inputs look like the source documents (W-2s, 1099s, lots, payments). A
mapping table converts them to writable facts.

### D4. One cited constants module per tax year

Every year-dependent value is a named fact with its source URL. Rule modules
hold no bare numbers, and a lint test fails on stray literals. Statutory
amounts that never index stay in their rule module, marked as statutory.

### D5. Year-to-year state moves through explicit files

`carryover-in.yaml` holds loss and charity carryforwards, after-tax 401(k)
basis, prior-year tax and AGI, and CA equivalents. The engine writes
`carryover-out.yaml`. Lot history stays as broker data outside the graph.

### D6. California rules share the dictionary under `/ca/`

CA modules read federal facts through module exports, so one trace can
follow a number from federal into CA.

### D7. Federal scope includes AMT, foreign tax credit, unrecaptured §1250 gain and the OBBBA itemized limit

Filers with stock compensation, fund income and large gifts are likely to
trigger them.

### J4. `engine/` imports DF's XML parsing code

`engine/` imports `readRawFacts` and `processFactsToDigestWrapper.ts` from
`df-client-app` by relative path, so there is one parser. If the coupling
becomes awkward, copy them (CC0).

### J5. Reference projects are read-only

UsTaxes, PolicyEngine-US and filedcom/opentax are AGPL-3.0; copying their
code would put AGPL obligations on this fork, so they are read for ideas
only. DF (CC0, verified in `LICENSE`) and PSL Tax-Calculator (CC0) may be
reused.

### J6. DF's lockfile is left as is

`direct-file/df-client/package-lock.json` is out of sync with its
`package.json` (picocolors 1.1.0 vs 1.1.1), so `npm ci` fails. Use
`npm install`, then restore the lockfile. `engine/` has its own lockfile.

### J7. Upstream HSA test failures are test data, not a tax rule

Twenty upstream MFJ age-55 catch-up tests in `hsa.test.ts` build birth dates
from the wall clock, so after 2024 the intended 56-year-olds evaluate as 54
and lose the $1,000 catch-up. With the clock fixed to 2024 all 123 pass. An
engine test pins the rule (born 1970-06-01, TY2026, self-only limit 5,400).

### J8. Inputs always carry DF's two filer items

DF creates a primary and a secondary filer for every return
(`TaxReturnService.java:292`), and rules such as `/employerIncomeSubtotal`
are incomplete without the secondary item, even for single filers. The YAML
mapper mirrors DF (the second item only carries `isPrimaryFiler: false`).
Rejected: rewriting those rules for one filer.

### J9. Year overlays

Rule modules read named facts in `tax/yearConstants.xml`, which holds TY2024
values so DF's tests run unchanged. `engine/years/<year>/yearConstants.xml`
replaces it for other years, and the loader refuses an overlay whose fact
paths differ from the base, so a missing figure cannot fall back to TY2024
silently. Facts with no source for the year keep the TY2024 value and say
`STALE`. Rejected: per-year copies of rule modules (drift) and a YAML table
generating XML (extra build step).

### J11. "Tax on an amount" is copied per use

The fact graph has no functions, so the tax-table-and-schedule computation
cannot be called with different inputs. Each use gets its own copy: taxable
income (copy 1, DF's original, switches on filing status), worksheet line 5
and Schedule D Tax Worksheet line 21. Copies 2 and 3 are single-filer only,
since `checkScope` rejects other statuses. A test asserts that each equals
copy 1's single branch except for its input fact. Rejected: a new engine
node (needs the JVM toolchain, D1) and generating XML from a template.

### J14. DF's UI flow tests are not maintained

DF's functional flow tests (`df-client-app/src/test/functionalFlowTests/`)
check which screen is shown next. Retiring a knockout (Additional Medicare
Tax, NIIT) changes that routing, so six cases in `income.test.ts` and five
in `deductions.test.ts` fail. This engine has no UI, so they stay unedited;
the tax-logic suites and DF's dictionary checks are the gates.

### J15. The OpenTaxSolver cross-check lives in a separate private repository

OpenTaxSolver is GPL-2.0-or-later and this fork is CC0, so the harness that
compares the engine with it, its scenarios and its tests stay out of this
repository. The harness imports `engine/` by relative path from a sibling
checkout and builds OpenTaxSolver from source.

## Tax treatment choices

Each entry gives the rule the engine applies, its source, and a status.

### T1. Schedule 1-A deductions are not modeled

OBBBA added 2025-2028 deductions on Schedule 1-A: qualified tips, overtime,
car loan interest, and an extra $6,000 for filers 65 or older. The engine
errors "Schedule 1-A not supported yet" for a filer 65 or older or for any
tip, overtime or car-loan input, rather than using $0. The phaseout
thresholds ($150,000 MAGI; $100,000 for car loans) are from press coverage,
not IRS text; verify against the Schedule 1-A instructions. Line 12f
(IRC §170(p), non-itemizers, excludes DAF gifts) is modeled with Schedule A.
Status: owner decision.

### T2. Add amounts with cents and round once

DF rounds each W-2's box 1 before summing (`formW2s.xml:1142-1149`). The
Form 1040 instructions say to add with cents and round only the total. With
two W-2s of $50,000.50, DF gives $100,002; the instructions give $100,001.
The engine rounds once, for W-2 boxes 1 and 2. Status: settled.

### T3. Schedule B totals add the rounded payer rows

When Schedule B is required, DF adds each payer's interest rounded to whole
dollars (`interest.xml`, citing its issue 8375); the instructions allow
rounding every amount if all are rounded. Summing the printed rows keeps
line 2 equal to Form 1040 line 2b. Ordinary and qualified dividends follow
the same rule, so line 3a cannot exceed 3b by a rounding dollar. T2 applies
where no schedule lists the amounts. Status: settled.

### T4. Foreign tax credit by election

Foreign tax up to $300 ($600 MFJ) from 1099s goes to Schedule 3 line 1,
limited to line 16 tax, with no Form 1116 (IRC §904(j); 2026 draft 1040
instructions, Schedule 3 line 1). The engine enforces only the dollar limit
and assumes the other conditions: all foreign income is passive and on 1099
payee statements, holding periods are met, the tax was legally owed, no Form
4563. Above the limit it stops ("Form 1116 not supported"). Status: settled.

### T5. Form 8615 (kiddie tax) is guarded, not modeled

A filer under 24 at year end whose interest, dividends and capital gain
distributions exceed the Form 8615 threshold ($2,700 for 2026 per the draft
1040 instructions; $2,600 for 2024) gets an input error. The guard ignores
the student and support tests, so it may refuse a return that needs no Form
8615 but never silently computes one that does. Status: settled.

### T6. Collectibles, term and noncovered basis on Form 8949

- Each lot carries `collectible: true` from the input, because a 1099-B may
  not mark collectibles such as gold or silver trust shares. Long-term
  collectible gain goes to the 28% Rate Gain Worksheet (code C); short-term
  collectible gain is ordinary short-term gain and never reaches it.
- A lot needs an explicit term when the 1099-B leaves box 2 blank; the
  engine never guesses.
- Noncovered lots (boxes B and E) with wrong basis: enter the correct basis
  in column (e) and $0 in column (g) with code B, per the Form 8949
  instructions. Covered lots (A and D) use a negative column (g) adjustment.

Not yet modeled: a grantor trust's monthly sales of metal for expenses.
Status: settled.

### T7. Schedule D totals are rounded once; worksheets read the rounded lines

Lines 7 and 15 are each rounded after adding rows with cents; line 16 is
their sum. Every worksheet reading lines 7, 15 or 16 uses the rounded
values so it agrees with Form 1040 line 7 (2026 draft Schedule D
instructions: add with cents, round only the total). Unrounded totals can
shift the tax-table row: a $20,000.40 gain understated tax by about $6.
Status: settled.

### T8. Form 8960 line 9b uses the ratio method

Line 9b lets an itemizer subtract state income tax allocable to investment
income; the Form 8960 instructions allow "any reasonable method". The
engine uses (net investment income / AGI) x state income tax deducted on
Schedule A, using the capped amount's pro rata share where the SALT cap
applies. Output shows the method and numbers, and `form8960Line9bOverride`
replaces the result to match filing software. Without itemizing, line 9b is
0, which can only overstate NIIT. Status: owner decision.

### T9. REIT dividends in 1099-DIV box 5 are assumed to meet the holding period

A REIT dividend qualifies for §199A only if shares were held more than 45
days around the ex-dividend date. Brokers report box 5 without checking, and
the engine takes it as reported, as it does box 1b. Short-term trading
around ex-dividend dates needs box 5 reduced by hand. Status: settled.

### T10. The 2026 0.5% charitable floor and the AGI limits

The 2026 draft Schedule A instructions say floor-disallowed gifts "are
permanently lost, unless your contributions for this year exceed other
deduction limitation amounts. See Pub. 526." The 2026 Pub 526 is not
published, so the engine follows the statute
(https://www.law.cornell.edu/uscode/text/26/170):

- **Ordering.** §170(b)(1)(I) applies the floor to gifts "otherwise
  allowable" after the AGI limits, in the order (D), (C), (B), (E), (A),
  (G): appreciated stock to a public charity or DAF, other noncash, cash.
- **Per year, not per category.** §170(d)(1)(C)(i) applies "in the case of
  any taxable year from which an excess is carried forward ... under any
  carryover rule". If any category exceeds its AGI limit that year, each
  category's floor-disallowed amount joins its own carryover; otherwise it
  is lost.
- **Standard-deduction years.** Floor amounts are treated as lost, with a
  warning; Pub 526 defers these rules to a tax practitioner.

Example (2026, single, $300,000 AGI): $120,000 of long-held stock given to a
DAF. The 30% limit allows $90,000, the floor removes $1,500 from that
category: deduction $88,500, carryover $31,500. Status: owner decision.

### T11. Schedule A modeling choices

- **Debt measure.** Mortgage debt uses Form 1098 box 2 (January 1 balance
  or origination). Amortizing balances only fall, so it is a safe screen for
  the limit; mid-year HELOC or construction draws are not modeled.
- **Grandfathered loans.** Loans on or before December 15, 2017 get the
  $1,000,000 limit. Binding-contract and refinance exceptions are not
  modeled; such loans count as new debt, which errors rather than
  misstates. Limits are statutory, in `scheduleA.xml`.
- **SALT rounding.** Worksheet line 7 (30% of the excess) is rounded before
  line 8, as every worksheet line is. At $505,005 of income this gives
  $40,398, not $40,399 (at most $1 apart).
- **Out of scope.** Local income tax, state tax withheld on 1099s, mortgage
  insurance (line 8d; errors if entered), medical expenses, investment
  interest, the sales-tax election.

Status: settled.

### T12. AMT scope choices

- **Follow the draft form.** Where earlier notes differ from the 2026 draft
  Form 6251, the draft wins: line 10 subtracts Schedule 3 line 1, and the
  line 7a trigger is the capital-gain-distributions box.
- **§68 and AMT.** The engine assumes AMT switches the 5.4% itemized cut
  off (historical §56(b)(1)(F)): Form 6251 line 3 subtracts the Itemized
  Deduction Worksheet reduction, and `eval` warns "unconfirmed behavior
  (T12)" when it is nonzero. The 2026 draft form and instructions are
  silent. It matters only above about $640,600 of taxable income, when AMT
  binds.
- **Elect to itemize.** When AMT is due, itemizing can lower total tax even
  below the standard deduction (i6251 tip). `electToItemize: true` forces
  it, and `eval` warns when it might help.
- **Not modeled.** Regular-tax-$0 AMT cases stay incomplete (DF's saver's
  credit and CTC limits need answers the headless input lacks); the MFS
  line 4 add-back waits for non-single filers; the foreign tax credit stays
  capped by regular tax, as the form directs.

Status: provisional — revisit spring 2027 (§68 assumption; check the final
2026 instructions).

### T13. The 0.5% floor on charitable carryovers

Carryovers are deducted in later years, oldest first, within each
category's AGI limits (Pub 526). Whether a carryover deducted in 2027 counts
toward that year's floor again is unsettled by the statute text and the
unpublished 2026 Pub 526. The engine assumes it does, in the same category
order, as the draft Charitable Contribution Limitation Worksheet (2026
draft Schedule A instructions) does by adding Schedule A line 14
(carryovers) into line 4 before subtracting the floor. `eval` warns
"unconfirmed behavior (T13)" when this happens.

- **What counts as an excess.** For floor carryover (T10), only
  current-year gifts over their AGI limits; leftover carryovers come from
  their own years (§170(d)(1)(C)(i): a year "from which an excess is
  carried forward").
- **Which year absorbs the floor.** The dollars deducted last (carryovers
  after current gifts, youngest vintage). That favors the taxpayer, and no
  amount outlasts its 5-year window.

Status: provisional — revisit spring 2027 (when the 2026 Pub 526 is
published).

### T14. Taxable 529 earnings are not NIIT investment income

The preamble to the proposed §1411 regulations, 77 FR 72612 (Dec. 5, 2012),
at 72622-23, "Income Inclusion From Tax-Exempt Trusts", says that for
distributions from "a qualified tuition program under section 529, a
Coverdell education savings account, an Archer medical savings account ...
or a health savings account", "a recipient of a distribution from a
tax-exempt trust will not be subject to tax under section 1411 on the
distribution". The Form 8960 line 7 instruction (Schedule 1 lines 8j and 8z)
covers 8z items that are themselves investment income, not these. The
engine keeps them off Form 8960; a test pins NIIT at 0 for the 529 example.
Status: settled.

### T15. Charitable carryovers across categories; Saver's Credit

- **Cross-category order.** Pub 526 orders carryovers within a category but
  not across. The engine lets allowed cash (60%) and other (50%) carryovers
  use capacity before current-year capital-gain property (30%), following
  §170(b)(1)(C)(i) ("taken into account after all other charitable
  contributions"); §170(d)(1)(A)(ii) could be read differently. The total
  deduction is the same; only which year's amount carries forward changes.
  Treas. Reg. §1.170A-10 would settle it.
- **Saver's Credit.** The input cannot express retirement deferrals (W-2
  box 12 D/E/G) or IRA/ABLE contributions, so the credit is always $0. DF
  also needs "not a full-time student", an assumed answer; without it every
  adult under the credit's AGI limit (about $38k single, TY2024) would have
  an incomplete total.

Status: settled.

### T16. Confirm remaining basis for 1099-DIV box 3

A nondividend distribution reduces remaining share basis. The filer
confirms the portion entered in box 3 is entirely within that basis by
setting `nondividendDistributionsWithinBasis: true` on the statement. The
engine leaves that portion untaxed. Report any excess as a Form 8949 lot
with zero basis and the actual holding period (IRS Pub. 550, Nondividend
Distributions, and Form 1099-DIV instructions, box 3).
Rejected: tracking basis per holding in the engine.
Status: owner decision.
