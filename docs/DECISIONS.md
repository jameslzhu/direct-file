# Decisions

Judgment calls about how this engine is built and how it treats tax
questions. Each entry says what was decided, why, and who decided it.

- **Owner** entries were decided by the project owner.
- **Agent** entries are judgment calls made during autonomous work. They
  stay marked `review: pending` until the owner reviews them.

Tax-treatment entries cite the IRS or FTB source that settles them.

## Project decisions

### D1. Run headless on Node with the committed engine build (Owner, 2026-12-10)

`engine/` runs the committed `js-factgraph-scala/src/main.js` under Node 20.
Install Java 21 and sbt only when an engine change becomes necessary, then
rebuild `main.js` from Scala source.
Rejected: JVM-first (large toolchain before any tax work) and a custom
evaluator (throws away the fact graph).

### D2. Keep the monorepo; add `engine/` at the root (Owner, 2026-12-10)

The XML stays in `direct-file/backend/src/main/resources/tax/` and is read
in place, so diffs against upstream stay readable. Pruning unused DF parts
happens later, as its own reviewed change.

### D3. Inputs are form-shaped YAML (Owner, 2026-12-10)

Input files look like the documents (W-2s, 1099s, lots, payments). A mapping
table converts them to writable facts. The engine can also emit the
resulting persister JSON for debugging.

### D4. One cited constants module per tax year (Owner, 2026-12-10)

Every value that changes by year becomes a named fact in a per-year module,
with its source URL. Rule modules hold no bare numbers. A lint test fails on
any stray literal. Statutory amounts that never index stay in their rule
module, marked as statutory.

### D5. Carry state between years through explicit files (Owner, 2026-12-10)

`carryover-in.yaml` holds what a year inherits: loss and charity
carryforwards, after-tax 401(k) basis, prior-year tax and AGI, and CA
equivalents. The engine writes `carryover-out.yaml`. Lot history stays as
broker data outside the graph. Full design before building (Milestone 11).

### D6. California rules live in the same dictionary under `/ca/` (Owner, 2026-12-10)

CA modules read federal facts through module exports, so one trace can
follow a number from federal into CA. Full design before building (Phase 3).

### D7. Add AMT, foreign tax credit, unrecaptured §1250 gain and the OBBBA itemized limit (Owner, 2026-12-10)

These are added to the federal scope because this filer's income profile is
likely to trigger them.

### D8. Work on a private Forgejo repo; GitHub gets approved `main` only (Owner, 2026-12-10)

Branches and PRs live on the owner's private Forgejo instance. The
public GitHub fork receives only reviewed `main`.

### D9. No second oracle beyond OpenTaxSolver for now (Owner, 2026-12-10)

PSL Tax-Calculator was considered and deferred. Revisit if OTS coverage
falls short.

### D10. Work runs autonomously; the owner reviews at the end (Owner, 2026-12-10)

The agent makes routine judgment calls itself and logs them below for
review. It still stops for ambiguous tax treatment.

## Agent judgment calls (review: pending)

### J1. Forgejo repo is private

The GitHub fork is public anyway, but work in progress need not be. Change
in Forgejo settings if you prefer public.

### J2. Roadmap now, detailed plans one milestone at a time

The design doc holds the whole roadmap. Detailed task plans are written as
each milestone starts, so later plans build on what earlier milestones
actually produced, not on guesses.

### J3. Codex lanes run with `--approve-for-me` and no `-s` flag

`codex exec` rejects `--approve-for-me` combined with `--sandbox`; the flag
already implies the workspace-write sandbox. A smoke test on 2026-12-10
confirmed: writes inside the worktree succeed, writes outside fail
("Read-only file system"), network is blocked. The Subpowers
`delegating-to-codex` skill still shows the old command; fixing it is a
separate change to the agents repo.

### J4. `engine/` reuses DF's XML parsing code by import, not copy

`engine/` imports `readRawFacts` logic and `processFactsToDigestWrapper.ts`
from `df-client-app` by relative path, so there is one parser. If that
coupling becomes awkward, copy them (CC0) into `engine/` in the pruning
change.

### J5. Reference projects are read-only

UsTaxes, PolicyEngine-US and filedcom/opentax are AGPL-3.0. Copying their
code would put AGPL obligations on this fork, so they are read for ideas
only. DF (CC0, verified in `LICENSE`) and PSL Tax-Calculator (CC0) may be
reused.

### J6. DF's lockfile is left as is; local installs use `npm install`

`direct-file/df-client/package-lock.json` is out of sync with its
`package.json` (picocolors 1.1.0 vs 1.1.1), so `npm ci` fails. Local
baselines run `npm install`, then restore the lockfile. `engine/` has its
own lockfile and never depends on df-client's.

### J7. Baseline: 20 upstream HSA tests already fail

On 2026-12-10 with Node 20.19, before any change:

- scenario, tax-calculation, standard-deduction and W-2 suites: 173 tests
  pass.
- `hsa.test.ts`: 20 fail, all in MFJ age-55 catch-up cases (the $1,000
  addition computes as $0).

**Root cause (M7, 2026-12-11): test data, not a tax rule.** The failing
MFJ fixtures in `hsa.test.ts` build birth dates from the wall clock.
Run in 2026 against DF's TY2024 dictionary, the intended 56-year-olds
evaluate as 54 and lose the $1,000 catch-up. With the clock fixed to
2024, all 123 HSA tests pass. The rule is fine for any filer, including
single. An engine test pins it: born 1970-06-01, TY2026, self-only
limit 5,400. DF's tests stay unedited, so the baseline remains 173/20.

### J8. Inputs always carry DF's two filer items

DF's backend creates a primary and a secondary filer for every new return
(`backend/.../TaxReturnService.java:292`). Several rules depend on it:
`/employerIncomeSubtotal` needs `/secondaryFilerWages`, which is
incomplete without a secondary item, even for single filers. The YAML
mapper mirrors DF: the second item only carries `isPrimaryFiler: false`.
The alternative was to rewrite those rules for one filer, which would
touch many DF modules for no tax-correctness gain.

### J9. One rule set; per-year constants modules

Rule modules reference named facts in `tax/yearConstants.xml`, which holds
TY2024 values so DF's own tests still run unchanged.
`engine/years/<year>/yearConstants.xml` replaces that module for other
years. The loader refuses an overlay whose fact paths differ from the
base, so a missing TY2026 figure can never fall back to TY2024 silently.

Two alternatives were rejected:

- Per-year copies of every rule module: rules would drift between years.
- A YAML table generating XML: an extra build step to learn.

Facts with no TY2026 source yet keep their TY2024 value and say `STALE`
in their description. The inventory report lists them.

### J10. Owner-exercise steps are implemented, not held

The roadmap marks some steps ★ as owner learning exercises. Since this run
is autonomous, Codex implements them so later milestones are not blocked.
Each ★ step's tests stay in place, so the owner can delete the
implementation and redo it against the same tests. The ★ steps are listed
in the closeout.

### J11. "Tax on an amount" is duplicated per amount, with a structure test

The fact graph has no functions, so the tax-table-and-schedule
computation can't be called with different inputs. The QDCG worksheet
needs it for taxable income (line 24) and the ordinary part (line 22). The
Schedule D Tax Worksheet will need it again.

Each use gets its own copy of the formula. A test asserts the copies are
identical except for their input fact, so they can't drift apart.

Rejected alternatives:

- A new engine node (`TaxOnAmount`): needs the JVM toolchain (D1).
- Generating the XML from a template: an extra build step to learn.

### J12. Codex can search the web; figures still go through the Coordinator

Codex's shell sandbox has no network, but its hosted `web_search` tool is
on by default. A 2026-12-10 lane used it to look up deadline dates, and
no shell command reached the network. Tax figures still reach Codex only
through assignments, from sources the Coordinator has extracted. Any
figure Codex finds on its own is checked against the primary source
before it is accepted.

### J13. When Codex hits its usage limit, code work pauses

On 2026-12-10 at 7:31 PM PST, Codex hit its plan's usage limit partway
through M3b, with a reset at 10:41 PM. The owner splits work between
Codex and Claude to spread usage, so implementation was not moved to
Claude subagents. Codex's partial work stayed uncommitted in the M3b
worktree.

The scheduled resume failed. A `send_later` reminder for 10:50 PM fired
but was denied (`ACCESS_DENIED`), because it targets a cloud session and
can't reach a local one. The owner noticed, and the lane was resumed by
hand at 1:03 AM on 2026-12-11. Future waits use an in-session timer.

### J14. DF's UI flow tests are not maintained when a knockout is retired

DF's functional flow tests (`df-client-app/src/test/functionalFlowTests/`)
check which screen the web app shows next. Retiring a knockout, as M4
does for Additional Medicare Tax and NIIT, changes that routing:

- six Medicare-wage cases in `income.test.ts` now go to W-2 boxes 10–11
  instead of a knockout screen;
- five NIIT cases in `deductions.test.ts`, one per filing status, no
  longer reach `net-investment-*-ko`.

The Medicare filter needs `NODE_OPTIONS=--max-old-space-size=8192` and
`--pool=forks` to avoid running out of memory. This engine has no UI, so those tests are
left failing and unedited. The tax-logic baseline (the five suites in
J7) and DF's dictionary checks remain the regression gates.

### J15. OpenTaxSolver is built from source, not run from shipped binaries

OTS 2025 (v23.07, sourceforge) ships prebuilt Linux binaries and full C
source. The Makefile only compiles, so the solvers this harness uses are
built with the system `cc` into `vendor-ots/ots-2025/built/`
(gitignored, next to the download). The shipped binaries are never
executed. The harness finds them through `OTS_BIN_DIR`. Tests skip
cleanly when OTS is absent.

## Tax treatment decisions

### T2. Add amounts with cents and round once (review: pending; fixed in M3a)

DF rounds each W-2's box 1 to whole dollars before summing them
(`formW2s.xml:1142-1149`). The Form 1040 instructions say that when
several amounts go on one line, add them with cents and round only the
total. With two W-2s of $50,000.50 each, DF gives $100,002 while the
instructions give $100,001. Fixed in M3a for W-2 boxes 1 and 2.
Found by the M1 review.

### T3. Schedule B totals add the rounded payer rows (review: pending)

When Schedule B is required, DF adds each payer's interest rounded to
whole dollars (`interest.xml`, citing its issue 8375). The instructions
allow rounding every amount on the return and its schedules, as long as
all of them are rounded. Schedule B prints one row per payer, so adding
the rounded rows keeps the printed line 2 equal to Form 1040 line 2b.
Ordinary dividends (Schedule B Part II) follow the same rule. Qualified
dividends (line 3a) don't appear on Schedule B, but they also use
per-payer rounding when Schedule B is required. That keeps line 3a from
exceeding line 3b by a rounding dollar. Flagged by the M3a review.

This is the exception to T2's round-once rule: T2 applies where no
schedule lists the individual amounts, as with W-2 wages. Either way the
difference is under $1 per payer.

### T4. Foreign tax credit by election: which conditions are assumed (review: pending)

Foreign tax up to $300 ($600 MFJ) from 1099s goes directly to Schedule 3
line 1, limited to line 16 tax, with no Form 1116 (IRC §904(j); 2026
draft 1040 instructions, Schedule 3 line 1). The engine enforces only
the dollar limit. It **assumes** the election's other conditions, which
hold for typical fund holdings:

- all foreign-source income is passive
- all of it is reported on 1099 payee statements
- the holding-period rules are met
- the tax was legally owed
- no Form 4563 is filed

Above the limit the engine stops ("Form 1116 not supported").

### T5. Form 8615 (kiddie tax) is guarded, not modeled

A filer under 24 at year end, with interest, dividends and capital gain
distributions over the Form 8615 threshold, gets an input error. The
threshold is $2,700 for 2026 (draft 1040 instructions) and $2,600 for
2024. The guard ignores the student and support tests, so it is
conservative: it can refuse a return that doesn't need Form 8615, but it
never silently computes one that does. This filer is past the age limit.

### T6. Collectibles, term and noncovered basis on Form 8949 (review: pending)

- **Collectibles are flagged per lot.** A 1099-B may not mark sales of
  gold or silver grantor-trust ETF shares as collectibles, so each lot
  carries `collectible: true` from the input. Long-term collectible gain
  goes to the 28% Rate Gain Worksheet (code C).
- **A lot needs an explicit term.** When the 1099-B leaves holding period
  blank (box 2), the YAML must give one. The engine never guesses.
- **Noncovered lots with wrong basis.** Enter the correct basis in
  column (e) and $0 in column (g) with code B, as the Form 8949
  instructions direct for boxes B and E. Covered lots (A and D) use a
  negative column (g) adjustment instead.

Owner, 2026-12-11: the gold and silver ETF positions were held short
term and sold quickly. Short-term collectible gain is ordinary
short-term gain, taxed at ordinary rates. It never reaches the 28%
worksheet, which applies only to long-term collectibles. M3b already
handles this (box A/B, code C, a test).

Still to do in Phase 5: the trust's monthly metal sales for expenses.
You owe tax on your share for each month you held shares. They are
reported on the 1099-B or the trust's grantor trust statement, often
without basis. Your basis for each is a slice of your purchase cost, and
that slice also reduces the basis of the shares you sold. The amounts
are small for short holdings but will be computed, not ignored.

### T7. Schedule D totals are rounded once; worksheets read the rounded lines (review: pending)

Schedule D line 7 (net short-term) and line 15 (net long-term) are each
rounded to whole dollars after adding their rows with cents. Line 16 is
their sum. Every worksheet that reads lines 7, 15 or 16 uses these
rounded values, so the worksheets agree with Form 1040 line 7. This
follows the rounding rule in the 2026 draft Schedule D instructions:
if you round, round every amount, but add with cents and round only the
total.

Before this fix, worksheets read the unrounded totals. A gain of
$20,000.40 could then shift the tax-table row and understate tax by about
$6. Found by the M3b review.

### T8. Form 8960 line 9b (state tax on investment income): ratio method (owner decided 2026-12-11)

Form 8960 line 9b lets an itemizer subtract the part of state and local
income tax that is allocable to investment income. It can only apply
once itemized deductions exist (M6), so M4 sets it to 0. That overstates
NIIT only if you itemize.

**Owner decision (2026-12-11): use the ratio method, with an override.**
Line 9b = (net investment income ÷ AGI) × state income tax actually
deducted on Schedule A. Where the SALT cap applies, the state income
tax counted is its pro rata share of the capped amount. Output shows the
method and the numbers. A YAML field can override the result, to match
the filing software. To be implemented after M6b.

Earlier note: The Form 8960 instructions
allow "any reasonable method" to allocate state income tax to investment
income. A common choice is the ratio of investment income to AGI, times
the state income tax deducted on Schedule A after the SALT cap. That is
a judgment call on ambiguous treatment, so it waits for the owner.
Leaving it at 0 only ever overstates NIIT, by about 3.8% of the
allocable tax.

### T9. REIT dividends in 1099-DIV box 5 are assumed to meet the holding period (review: pending)

A REIT dividend qualifies for the §199A deduction only if the shares were
held more than 45 days around the ex-dividend date. Brokers report box 5
without checking that. The engine takes box 5 as reported, the same way
it takes box 1b (qualified dividends), which has a similar test. For
long-held fund positions this is safe. Short-term trading around
ex-dividend dates would need box 5 reduced by hand.

### T11. Schedule A modeling choices in M6a (owner 2026-12-11: no mortgage or HELOC, so the mortgage rules don't apply)

- **Debt measure.** Mortgage acquisition debt uses Form 1098 box 2 (the
  balance on January 1, or at origination). Interest is fully deductible
  only if debt stays within the limit at all times in the year, and
  amortizing balances only fall, so box 2 is a safe screen. Draws on a
  HELOC or construction loan during the year are not modeled.
- **Grandfathered loans.** Loans on or before December 15, 2017 get the
  $1,000,000 limit. Binding-contract and refinance exceptions are not
  modeled: such loans count as new debt, which errors rather than
  misstates. The limits are statutory, kept in `scheduleA.xml`. MFS
  halves are dormant until non-single filers are supported.
- **SALT rounding.** Worksheet line 7 (30% of the excess) is rounded to
  whole dollars before line 8, as every worksheet line is when rounding.
  At $505,005 of income this gives $40,398, against $40,399 if only the
  final line were rounded. Both follow the IRS rule, and the difference is
  at most $1 of deduction.
- **Out of scope.** Local income tax, state tax withheld on 1099s,
  mortgage insurance (line 8d; errors if entered), medical expenses,
  investment interest and the sales-tax election.

### T10. How the 2026 0.5% charitable floor meets the AGI limits (owner decided 2026-12-11)

The 2026 draft Schedule A instructions say gifts disallowed by the 0.5%
floor "are permanently lost, unless your contributions for this year
exceed other deduction limitation amounts. See Pub. 526." The 2026
Pub 526 isn't published yet. The engine follows the statute
(https://www.law.cornell.edu/uscode/text/26/170). The M6b reviewer read
its full text:

- **Ordering.** §170(b)(1)(I) applies the floor to gifts "otherwise
  allowable" after the AGI limits. It reduces them in a fixed order:
  (D), (C), (B), (E), (A), (G). For this filer that means appreciated
  stock to a public charity or DAF (C) first, then other noncash gifts
  (A), then cash (G).
- **Carryover is decided per year, not per category.** §170(d)(1)(C)(i)
  applies "in the case of any taxable year from which an excess is
  carried forward ... under any carryover rule". If any category
  exceeds its AGI limit that year, each category's floor-disallowed
  amount joins that category's own carryover. If no category exceeds
  its limit, the floor amount is lost.

  The first version of this entry gated carryover per category, from a
  fetch that cut that sentence off. The M6b review corrected it.

Example (2026, single, $300,000 AGI): $120,000 of long-held stock given
to a DAF. The 30% limit allows $90,000. The floor removes $1,500 from
that same category. Deduction $88,500, carryover $31,500.

**Owner decision (2026-12-11):** in a year the standard deduction is
taken, floor-disallowed amounts are treated as lost, and the warning
stays. Previously open: whether a floor amount carries forward from a
year in which you took the standard deduction. Pub 526 defers its
standard-deduction carryover rules to a tax practitioner. The engine
computes the carryover and warns.

### T12. AMT scope choices in M8 (review: pending)

- **Follow the draft form.** Where the plan's transcription differed from
  the 2026 draft Form 6251, the draft wins: line 10 subtracts Schedule 3
  line 1, and the line 7a trigger is the capital-gain-distributions box.
- **§68 and AMT: owner guess (2026-12-12), revisit spring 2027.** AMT
  switches the 5.4% itemized cut off (the historical §56(b)(1)(F) rule):
  Form 6251 line 3 subtracts the Itemized Deduction Worksheet reduction,
  and `eval` warns "unconfirmed behavior (T12)" when it is nonzero.
  Earlier note (superseded by the guess above): the draft takes line 1a after the 5.4%
  itemized limit (§68) and line 2a as Schedule A line 7. Historically
  §56(b)(1)(F) switched §68 off for AMT, and pre-2018 forms added the
  reduction back. Neither the 2026 draft form nor its instructions
  mention it. The engine follows the draft; check the final 2026
  instructions. It affects only taxable income above about $640,600,
  and only when AMT binds.
- **Elect to itemize.** When AMT is due, itemizing can lower total tax
  even with itemized deductions below the standard deduction (i6251
  tip). `electToItemize: true` forces it, and `eval` warns when this
  might help.
- **Not modeled.** Very low-income AMT cases (regular tax $0) stay
  incomplete, because DF's saver's credit and CTC limits need answers
  the headless input doesn't collect; `eval` explains this. The MFS line
  4 add-back waits for non-single filers. The foreign tax credit stays
  capped by regular tax, as the form directs, even when AMT is due.
- **DF PDFs.** DF's 2024 Schedule 2 PDF mapping would show AMT on line
  1z. This fork doesn't use DF's PDF output.

### T14. Taxable 529 earnings are not NIIT investment income (review: pending)

The M10 reviewer read the 2026 draft Form 8960 line 7 instructions
("other items of NII ... Schedule 1 lines 8j and 8z") as making taxable
529 earnings net investment income. Codex disagreed. Checking the
source settled it: the preamble to the proposed §1411 regulations,
77 FR 72612 (Dec. 5, 2012), at 72622–23, "Income Inclusion From
Tax-Exempt Trusts", says that for distributions from "a qualified
tuition program under section 529, a Coverdell education savings
account, an Archer medical savings account ... or a health savings
account", "a recipient of a distribution from a tax-exempt trust will
not be subject to tax under section 1411 on the distribution". The line
7 instruction covers 8z items that are themselves investment income;
529 earnings are not. The engine keeps them off Form 8960, and a test
pins NIIT at 0 for the 529 example. The same rule covers HSA and
Archer MSA distributions.

### T13. Does the 0.5% floor apply again to charitable carryovers? (owner guess 2026-12-12; revisit spring 2027)

Carryovers from earlier years are deducted in later years, oldest first,
within each category's AGI limits (Pub 526). From 2026 on, the 0.5%
floor reduces gifts "otherwise allowable". Whether a carryover being
deducted in 2027 counts toward that year's floor (reduced again), or was
already floored in its own year, isn't settled by the statute text
reviewed here, and the 2026 Pub 526 isn't published.

**Supporting text.** The draft Charitable Contribution Limitation
Worksheet (2026 draft Schedule A instructions) adds Schedule A line 14
(carryovers) into its line 4 before subtracting the floor, which
supports the owner's guess.

**Agent clarifications (M12 review):**

- **What counts as an excess.** For floor carryover (T10), only
  current-year gifts over their AGI limits count; leftover carryovers
  from earlier years do not. §170(d)(1)(C)(i) applies to a year "from
  which an excess is carried forward", and leftover carryovers are
  carried from their own years. The draft instructions say "unless your
  contributions for this year exceed...".
- **Which year absorbs the floor.** Within a category, the floor comes
  out of the dollars deducted last: carryovers after current gifts, and
  the youngest carryover vintage used. That favors the taxpayer, and no
  amount can extend past its original 5-year window.

**Owner decision (2026-12-12), a provisional guess:** in a floor year, a
carryover being deducted counts toward that year's floor, so it is floored
again, in the same statutory category order. `eval` warns "unconfirmed
behavior (T13)" whenever this happens. Revisit when the 2026 Pub 526 is
published (spring 2027).

Previously the engine applied carryovers only in years without the floor
(TY2024 and earlier) and errored in floor years: "charitable carryover
applied in a 0.5%-floor year (TY2026+): needs owner decision T13". This
first matters for the owner's TY2027 return, if a DAF gift in 2026
exceeds the 30% limit.

### T15. Charitable carryovers across categories; Saver's Credit assumption (review: pending)

- **Cross-category order.** Pub 526 sets the order within a category:
  current gifts first, then carryovers oldest first. It doesn't say which
  categories go first. The engine lets allowed cash (60%) and other (50%)
  carryovers use up capacity before current-year capital-gain property
  (30%), following §170(b)(1)(C)(i) ("taken into account after all other
  charitable contributions"). §170(d)(1)(A)(ii) could be read
  differently. The total deduction is the same either way; only which
  year's amount carries forward changes. Treas. Reg. §1.170A-10 would
  settle it if it ever matters.
- **Saver's Credit.** The input can't express retirement deferrals (W-2
  box 12 D/E/G) or IRA/ABLE contributions, so the credit is always $0.
  DF also needs "not a full-time student", now an assumed answer. Without
  it, every adult under the credit's AGI limit (about $38k single for
  TY2024) had an incomplete total, not just the low-income AMT case T12
  described. Found by the M11 review.

### T1. OBBBA's Schedule 1-A deductions are not modeled (owner confirmed 2026-12-11: under 65, no tips or overtime)

OBBBA added deductions for 2025–2028 on the new Schedule 1-A: qualified
tips, qualified overtime, car loan interest, and an extra $6,000 for
filers 65 or older. For this filer they are assumed to be zero:

- **Senior deduction:** needs age 65+.
- **Tips, overtime, car loan interest:** these phase out as MAGI rises
  above $150,000 ($100,000 for car loans). At this filer's expected
  income they are fully phased out.

The 2026 Form 1040 also adds line 12f, a charitable deduction for
non-itemizers (IRC §170(p)). It is not modeled yet; M6 handles it with
Schedule A, because it applies only when the standard deduction is
taken. DAF gifts don't qualify for it.

The owner confirmed on 2026-12-11: under 65, no tip or overtime income.
They asked that other cases be handled gracefully. Planned: the engine
errors with "Schedule 1-A not supported yet" for a filer 65 or older at
year end, or for any tip, overtime or car-loan input, instead of
silently using $0. Modeling Schedule 1-A fully is an optional later
milestone.

Originally: confirm the filer is under 65, has no qualified tips, and is not far
below the expected income. If any of these fail, Schedule 1-A needs a
milestone. Source to verify the phaseouts against: the 2026 Schedule 1-A
instructions, once published. The thresholds above are from the agent's
reading of OBBBA coverage and are **not yet verified** against IRS text.
