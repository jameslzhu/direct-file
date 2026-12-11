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

This was not changed or investigated here. M7 (HSA) investigates it,
since a single filer's catch-up may hit the same path.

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

The trust's monthly metal sales for expenses (reported on its annual
grantor trust statement) are not modeled yet. That approach needs owner
approval in Phase 5.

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

### T8. Form 8960 line 9b (state tax on investment income) waits for M6 (review: pending)

Form 8960 line 9b lets an itemizer subtract the part of state and local
income tax that is allocable to investment income. It can only apply
once itemized deductions exist (M6), so M4 sets it to 0. That overstates
NIIT only if you itemize.

**Owner decision needed (still 0 after M6a).** The Form 8960 instructions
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

### T11. Schedule A modeling choices in M6a (review: pending)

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

### T1. OBBBA's Schedule 1-A deductions are not modeled (review: pending)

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

Confirm the filer is under 65, has no qualified tips, and is not far
below the expected income. If any of these fail, Schedule 1-A needs a
milestone. Source to verify the phaseouts against: the 2026 Schedule 1-A
instructions, once published. The thresholds above are from the agent's
reading of OBBBA coverage and are **not yet verified** against IRS text.
