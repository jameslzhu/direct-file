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
arithmetic; the `Round` node rounds to whole dollars HALF_UP.
`Multiply` of a `Rational` and a `Dollar` multiplies by the numerator,
then divides by the denominator (`compnodes/Multiply.scala:165-176`), and
stores the result to the cent, rounded half to even.

- **Bracket rates and 15/20/25/28% are exact.** They have at most two
  decimal places and apply to whole-dollar amounts, so nothing is lost.
- **Rates with more decimal places can double-round.** 0.9%, 1.45% and
  3.8% can produce, say, $9.495. That is first stored as $9.50, and
  `Round` then gives $10, while the IRS rule (drop amounts under 50
  cents) gives $9. Form 8959 and 8960 therefore compute the whole-dollar
  result exactly: take the whole dollars, then add 1 only if the exact
  remainder is at least half a dollar. Found by the M4 review.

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

### Worked example: how Form 1040 line 16 tax is computed

This is the first tax rule in the fork that you can trace end to end.

1. **Taxable income** (line 15) is AGI minus deductions, floored at zero
   (`/taxableIncome`, shown above).
2. **Tax table or schedule.** Under $100,000, the IRS publishes a *tax
   table*: rows $50 wide, each row taxed at its midpoint. `/roundedTaxableIncome`
   reproduces that rule: round down to a multiple of $50, then add $25.
   There are smaller rows below $3,000. At $100,000 and above, the exact
   amount is used. So taxable income of $50,400 is taxed as $50,425, which
   is in the 22% bracket even though $50,400 is the top of the 12%
   bracket.
3. **Rate schedule** (`/tentativeTaxFromTaxableIncome`). Each bracket reads
   "base tax plus rate × the excess over the bracket floor". For a 2026
   single filer, $383,900 of taxable income is in the 35% bracket:
   $58,448 + 35% × ($383,900 − $256,225) = $103,134.25. The `Round` node
   rounds that to $103,134 (HALF_UP).
4. **Where the numbers live.** Bracket ceilings and base tax amounts are
   named facts in the `yearConstants` module
   (`/ordinaryRateSingleBracket5Ceiling` and so on). The rates themselves
   are statutory and stay in the formula. TY2024 values are in
   `tax/yearConstants.xml`; TY2026 values in `engine/years/2026/yearConstants.xml`,
   each citing Rev. Proc. 2025-32 §4.01.

Try it: `npx tsx src/cli.ts explain fixtures/synthetic/single-w2-400k-ty2026.yaml /tentativeTaxFromTaxableIncome --depth 2`.

### Worked example: qualified dividends and the 0/15/20% rates

When a return has qualified dividends (line 3a) or capital gain
distributions (line 7), line 16 no longer comes straight from the rate
schedule. It comes from the Qualified Dividends and Capital Gain Tax
Worksheet in the 1040 instructions, implemented line by line as
`/qdcgLine1` … `/qdcgLine25` in `tax/qdcgWorksheet.xml`.

The idea: split taxable income into two stacks. The **ordinary** stack
(line 5) is taxed on the normal schedule. The **preferential** stack
(qualified dividends plus net gain, line 4) sits on top of it and is
taxed by how high it reaches:

- **0%:** up to $49,450 of total taxable income (2026 single).
- **15%:** up to $545,500.
- **20%:** above that.

Example, 2026 single, $200,000 wages and $20,000 qualified dividends.
Taxable income is $203,900, and the ordinary stack is $183,900:

- **Line 22:** ordinary tax on $183,900 = $36,734.
- **0% portion:** none, because the ordinary stack alone is already past
  $49,450.
- **15% portion:** all $20,000, since the top of the stack ($203,900) is
  under $545,500. 15% × $20,000 = $3,000.
- **Line 23:** $39,734.
- **Line 24:** ordinary tax on all $203,900 = $41,704.
- **Line 25 (and line 16):** the smaller of lines 23 and 24, $39,734.

The fact graph has no functions, so "tax on an amount" is written out
twice: once for taxable income (`/ordinaryTaxOnTaxableIncome`) and once
for worksheet line 5 (`/ordinaryTaxOnQdcgLine5`). A test fails if the two
copies differ anywhere except their input (DECISIONS.md J11).

### Worked example: from broker lots to Schedule D

`tax/capitalGains.xml` turns each lot into a Form 8949 row:

- **Box:** short or long term, crossed with whether basis was reported to
  the IRS (A/D yes, B/E no) or there was no 1099-B (C/F).
- **Gain:** column (h) = proceeds − basis + adjustment.
- **Codes:**
  - **W (wash sale):** adds back the loss the broker disallowed.
  - **B (wrong basis):** typical for RSUs. A broker reports $0 basis for
    shares whose value was already taxed on your W-2; the correct basis
    is the fair market value at vest. For covered lots the fix is a
    negative adjustment. For noncovered lots the correct basis goes
    straight in column (e).
  - **C (collectible):** marks gold and silver ETF lots for the 28% rate.

Schedule D then nets the short-term rows (line 7) and the long-term rows
plus fund capital gain distributions (line 15):

- A net loss is deductible only up to $3,000. The rest carries to next
  year, split into short-term and long-term.
- Lines 18 and 19 pull out the gains taxed at higher capped rates:
  collectibles at 28% and unrecaptured §1250 gain from REITs at 25%.

When either is positive, line 16 comes from the 47-line Schedule D Tax
Worksheet (`tax/scheduleDTaxWorksheet.xml`) instead of the shorter QDCG
worksheet. It stacks the layers on top of ordinary income: 0/15/20%
gains, then 25%, then 28%.

Example: $300,000 wages plus a $20,000 long-term gain on a gold ETF.
Ordinary tax on everything would be $75,134.25. Taxing the $20,000 at
28% instead of the 35% bracket saves $1,400, so line 16 is $73,734.

### Worked example: the two surtaxes (Forms 8959 and 8960)

High earners owe two flat surtaxes on top of income tax. Both thresholds
are set by statute and not indexed: $200,000 single, $250,000 MFJ.

- **Additional Medicare Tax** (`tax/form8959.xml`): 0.9% of Medicare wages
  (W-2 box 5) over the threshold, on Schedule 2 line 17b (2026). Employers
  withhold the extra 0.9% only on what they themselves pay above $200,000.
  So Form 8959 also works out how much of W-2 box 6 was extra (box 6 minus
  1.45% of box 5) and credits it as a payment on Form 1040 line 25c. On a
  $400,000 W-2 the tax is $1,800, and the withholding credit is $1,800.
- **Net Investment Income Tax** (`tax/form8960.xml`): 3.8% of the smaller
  of net investment income and the amount AGI exceeds the threshold.
  Investment income is taxable interest, ordinary dividends and net capital
  gain; a net loss counts only up to $3,000. The result goes on Schedule 2
  line 6 (2026). With $180,000 of wages and a $50,000 stock gain, AGI is
  $30,000 over the threshold, so NIIT is 3.8% × $30,000 = $1,140.

Before M4, Direct File refused such returns with knockouts. Those facts
remain but always evaluate to false (DECISIONS.md J14).

### Worked example: the REIT dividend deduction (Form 8995)

REIT dividends are mostly ordinary dividends (1099-DIV box 1a), taxed at
ordinary rates. Section 199A gives back 20% of the qualified part (box 5)
as a deduction from taxable income. It does not reduce AGI, so NIIT and
Additional Medicare Tax are unchanged. The deduction is capped at 20% of
taxable income before the deduction, minus net capital gain and qualified
dividends (Form 8995 lines 11–14).

`tax/form8995.xml` computes it once. Above the taxable-income threshold
($201,750 single in 2026), the IRS requires Form 8995-A instead, but for
REIT dividends alone the result is the same. The engine just flags which
form to file. Example: $300,000 wages and $10,000 of REIT dividends gives
a $2,000 deduction and Form 8995-A.

### Worked example: itemizing under 2026 rules (Schedule A)

`tax/scheduleA.xml` builds Schedule A and the engine takes whichever is
larger: itemized deductions, or the standard deduction plus the
non-itemizer charitable deduction (line 12f).

- **SALT.** State income tax actually paid in 2026 (W-2 box 17, estimated
  payments made in 2026, last year's balance paid in 2026), plus property
  taxes. The total is capped at $40,400. Above $505,000 of income the cap
  shrinks by 30% of the excess, but never below $10,000. At $600,000 the
  cap is $40,400 − 30% × $95,000 = $11,900.
- **Charity.** Gifts count only above 0.5% of AGI (new for 2026). A
  $5,000 gift at $300,000 AGI deducts $3,500.
- **The 37% bracket.** When income tops $640,600, itemized deductions are
  cut by 5.4% of the smaller of the itemized total and the excess.
- **Line 12f.** A non-itemizer can deduct up to $1,000 of cash gifts to
  public charities, but not gifts to a DAF. The IRS says to count it
  when deciding whether to itemize, so the engine compares itemized
  deductions against the standard deduction plus line 12f.

Example: $300,000 wages, $50,000 of state and property tax, $20,000
mortgage interest and $5,000 to charity. Itemized deductions are
$40,400 + $20,000 + $3,500 = $63,900, and total tax is $52,908.

### Worked example: a donor-advised fund bunching year

Giving appreciated stock you've held more than a year to a public charity
or a DAF sponsor lets you deduct its full market value, and the gain is
never taxed. `tax/scheduleA.xml` implements Pub 526 Worksheet 2 for these
gifts:

- **Limits.** Cash is limited to 60% of AGI. Noncash gifts are limited to
  what is left of 50% of AGI after cash, and appreciated stock also to
  30% of AGI.
- **The 2026 floor.** What's left after the limits is reduced by 0.5% of
  AGI, in the order the statute sets: appreciated stock first, then
  other noncash gifts, then cash.
- **Carryover.** Anything over a limit carries forward 5 years. A
  floor-disallowed amount carries forward only within a category that
  also hit its limit; otherwise it's gone (DECISIONS T10).

Example (2026, single): $300,000 wages and $120,000 of stock (basis
$20,000) given to a DAF:

- The 30% limit allows $90,000, and the floor removes $1,500, so the
  deduction is $88,500.
- $31,500 carries to 2027.
- Itemized deductions are $128,900 with SALT, and total tax is $34,562.
- Form 8283 Section A lists the stock gift.

### Worked example: the HSA (Form 8889)

DF's `tax/hsa.xml` already models Form 8889. M7 feeds it TY2026 limits
and a YAML input.

- **Employer and payroll contributions** come from W-2 box 12 code W.
  They are already left out of box 1 wages.
- **Contributions you make yourself** are deducted, up to the limit:
  $4,400 self-only or $8,750 family, plus $1,000 at 55+.
- **Partial-year coverage** prorates the limit by months.
- **Errors:** excess contributions and non-medical withdrawals error out
  rather than being computed.

Example: $3,000 through payroll plus $1,400 on your own gives a $1,400
deduction and AGI $1,400 lower.

**Form 8960 line 9b** (owner decision T8): when you itemize, NIIT is
reduced by the share of state income tax attributable to investment
income. That share is (investment income ÷ AGI) × state income tax
deducted after the SALT cap. `eval` prints the computed value and the
method, and `form8960Line9bOverride` replaces it.

### Worked example: alternative minimum tax (Form 6251)

AMT is a second tax calculation. It disallows some deductions and taxes
some exempt income, then applies 26% and 28% rates above an exemption.
You pay the larger of regular tax and this "tentative minimum tax".
`tax/form6251.xml` implements the 2026 draft Form 6251.

For this filer two items get added back:

- **State and local taxes**, or the standard deduction if you don't
  itemize.
- **Private activity bond interest.** It is tax-free for regular tax but
  not for AMT. Municipal bond funds report it in 1099-DIV box 13 (box 9
  on a 1099-INT).

Qualified dividends and long-term gains keep their 0/15/20% rates under
AMT (Part III). The 2026 exemption is $90,100 single. It phases out at
50% above $500,000 (OBBBA doubled the rate from 25%).

Example: $150,000 wages and $50,000 of private activity bond interest
from a muni fund. AMT income is $200,000, and 26% × ($200,000 − $90,100)
= $28,574 against regular tax of $24,734, so AMT is $3,840. Without that
bond interest, this filer's capped SALT rarely triggers AMT.

### Worked example: the estimated-tax safe harbor (Form 2210)

Tax has to be paid during the year, through withholding or quarterly
estimates. You avoid an underpayment penalty if each quarter's payments
reach a quarter of the smaller of:

- 90% of this year's tax, or
- 110% of last year's tax (100% if last year's AGI was $150,000 or less).

`tax/form2210.xml` runs the Part III regular method across the four due
dates (Apr 15, Jun 15, Sep 15, Jan 15). Withholding counts as paid
evenly, and dated estimates count toward their quarter. A shortfall
carries into the next quarter; so does an overpayment.

Example: $104,934 of 2026 tax, $91,800 withheld, last year's tax
$100,000 on AGI over $150,000. The requirement is the smaller of
$94,440.60 and $110,000, so $23,610.15 per quarter. Withholding covers
$22,950 per quarter. A single $3,000 estimate in April closes every
quarter's gap. Inputs: `federalEstimatedPayments[]` and
`carryoverIn.priorYear.tax` / `priorYear.agi`.

The penalty's dollar amount needs the IRS's 2026 quarterly interest
rates and isn't computed yet. The engine reports whether a penalty
applies and each quarter's shortfall.

### Worked example: after-tax 401(k) rollovers and 529 withdrawals (synthetic)

These are groundwork for future years; nothing is expected for 2026.

- **Split rollovers** (`tax/rollovers.xml`, Notice 2014-54). A 401(k)
  distribution holds pretax and after-tax dollars. The Notice assigns
  pretax dollars first to direct rollovers, then to 60-day rollovers.
  Pretax that lands in a Roth, or isn't rolled over, is taxable. So
  $80,000 pretax to a traditional IRA and $20,000 after-tax to a Roth IRA
  gives $0 taxable. Sending $30,000 to the Roth instead makes $10,000 of
  pretax a taxable conversion. An in-plan Roth rollover is taxable only
  on its earnings (1099-R box 2a).
- **529 withdrawals** (`tax/form1099Q.xml`). Earnings are taxable in
  proportion to the part of the withdrawal not covered by adjusted
  qualified expenses. That part also owes a 10% additional tax (Form
  5329 Part II). Example: $10,000 withdrawn, $4,000 of it earnings, and
  $5,000 of expenses gives $2,000 taxable and $200 additional tax.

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
for TY2025 and TY2026 (DECISIONS.md J9). The loader swaps in the overlay
matching the return's `taxYear`. Rules that start in 2026, such as the
0.5% charitable floor and the 5.4% itemized limit, are switched off in
earlier years by their constants (a rate of 0), not by year checks in
the rules.
In `docs/audits/m2-constants-inventory.md` (historical; regenerate with
`npx tsx scripts/constants-inventory.ts`), `STALE` marks overlay facts
without a TY2026 source, while year-dependent literals outside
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
  stale facts in each year overlay. The one-time reports
  `docs/audits/m1-scope-audit.md` and `m2-constants-inventory.md` came from
  scripts like it and are historical; nothing keeps them in sync.

A DF quirk: every return carries two filer items, primary and secondary
(DECISIONS.md J8), because some rules read the secondary filer's wages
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
