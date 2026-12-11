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

## Tax treatment decisions

None yet. Each form's milestone adds entries here.
