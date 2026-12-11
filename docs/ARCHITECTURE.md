# Architecture

How this fork computes a tax return, and where each piece lives. This is a
living document: each milestone updates it. Decisions and their rationale
live in [DECISIONS.md](DECISIONS.md); the roadmap lives in
[superpowers/specs/2026-12-10-tax-engine-design.md](superpowers/specs/2026-12-10-tax-engine-design.md).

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
outside the graph (see DECISIONS.md).

Money is `Dollar` (`types/Dollar.scala`): 2 decimal places, HALF_EVEN on
arithmetic; the `Round` node rounds to whole dollars HALF_UP. Converting a
`Rational` to `Dollar` passes through a 32-bit float (`Dollar.scala:57`),
which can lose cents on large amounts. Milestone 1's scope audit checks
whether any rule hits that path.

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

Milestone 2 moves these into one cited constants module per tax year.

## This fork's runtime (planned; updated as built)

```
inputs.yaml ──► engine/ (Node + TypeScript)
                 ├─ load XML from backend/src/main/resources/tax
                 ├─ map YAML → persister JSON (writable facts)
                 ├─ build graph with the committed main.js
                 └─ read results + explanations ──► reports
```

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
