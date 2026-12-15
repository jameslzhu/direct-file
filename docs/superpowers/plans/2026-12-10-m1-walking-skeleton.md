# M1 Walking Skeleton Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Run DF's fact graph headless from Node: load the XML, feed in a return from a YAML file, print results and explanations, and audit DF's hidden scope limits on a high-income return.

**Architecture:** A standalone `engine/` package at the repository root. It reads the XML in place from `direct-file/backend/src/main/resources/tax/`, reuses DF's digest conversion, and builds the graph with the committed `main.js`. YAML inputs map to DF persister JSON.

**Tech Stack:** Node 20, TypeScript run with `tsx`, `vitest`, `fast-xml-parser` ^4.4.1, `yaml` ^2.

**Spec:** [../specs/2026-12-10-tax-engine-design.md](../specs/2026-12-10-tax-engine-design.md); background in [../../ARCHITECTURE.md](../../ARCHITECTURE.md).

## Global Constraints

- Do not modify anything under `direct-file/` in this milestone. Import from it by relative path.
- All fixtures are synthetic. No real names, SSNs, EINs, addresses or employer names. Use TIN `123456789`-style placeholders and "Example Corp".
- Tax year stays TY2024 in this milestone (constants change in M2).
- `engine/` must not depend on React or the df-client workspace's `node_modules`. It has its own dependency set.
- Code comments state local intent only; rationale goes in commit messages.

## Review Focus

1. **An input names a fact path that does not exist or is not writable.** Expect a clear error naming the path, not a silent ignore. Test in Task 1.
2. **A result is incomplete.** Expect the CLI to print `incomplete`, never a number or `0`. Test in Task 1.
3. **The YAML omits a required field (e.g. W-2 wages).** Expect a validation error naming the field. Test in Task 3.
4. **Amounts with cents or given as strings ("1,234.56").** Expect plain numbers with up to 2 decimals to be accepted; strings with commas rejected. Test in Task 3.
5. **The two-filer collection.** DF creates a primary and a secondary filer item for every return (`TaxReturnService.java:292`), and rules such as `/secondaryFilerWages` need the secondary item to exist even for single filers. Expect the mapper to create both, with the secondary marked `isPrimaryFiler: false` and nothing else set, and the audit to note facts that read the secondary filer. Test in Task 3. (Revised 2026-12-10, see DECISIONS.md J8.)

---

### Task 1: Load the dictionary and evaluate a DF scenario

**Files:**
- Create: `engine/package.json`, `engine/tsconfig.json`, `engine/vitest.config.ts`
- Create: `engine/src/dictionary.ts`, `engine/src/graph.ts`, `engine/src/cli.ts`
- Test: `engine/test/graph.test.ts`

**Interfaces:**
- Produces:
  - `loadDictionary(xmlDir?: string): FactDictionary`. Defaults to `../direct-file/backend/src/main/resources/tax` relative to `engine/`. Uses DF's `processFactsToDigestWrapper.ts` and the same parser options as DF's `readRawFacts.ts`, but takes the folder as a parameter and does not log per file.
  - `buildGraph(dictionary: FactDictionary, persisterFacts: Record<string, unknown>): FactGraph`. Mirrors `InterceptingFactGraph.ts:117-133` without its UI parts. Throws on unknown or non-writable paths, like `setupFactGraph.ts:20-52`.
  - `readFact(graph: FactGraph, path: string): { complete: boolean; value?: string }`
  - CLI: `npx tsx src/cli.ts eval <persister.json> <factPath>...` prints one `path<TAB>value` line per path, with `incomplete` when not complete.
- Consumes: `direct-file/df-client/js-factgraph-scala/src/main.js` (CommonJS; load it with `createRequire`).

- [ ] **Step 1: Write the failing tests.** Load `direct-file/df-client/df-client-app/src/test/scenarioTests/jsonScenarios/ats-1.json`. Add the default facts that `setupFactGraph.ts:62-91` adds, implemented as `withDfTestDefaults(facts)` in the test file. Then assert:
  - `/agi` = `39674.00`
  - `/totalIncome` = `39674.00`
  - `/standardOrItemizedDeductions` = `14600.00`
  - `/achPaymentDate` is incomplete

  Also add: `buildGraph` throws with the path in its message for `/noSuchFact` and for a derived path (`/agi`).
- [ ] **Step 2: Run `cd engine && npx vitest --run`.** Expected: FAIL (modules missing).
- [ ] **Step 3: Implement** `dictionary.ts`, `graph.ts`, `cli.ts`.
- [ ] **Step 4: Run `npx vitest --run`.** Expected: all pass. Then run `npx tsx src/cli.ts eval <ats-1 with defaults> /agi /totalTax` and record the output in the handoff.
- [ ] **Step 5: Leave changes uncommitted** (Codex lane); the Coordinator commits.

### Task 2: Explain a result

**Files:**
- Create: `engine/src/explain.ts`
- Modify: `engine/src/cli.ts` (add `explain`)
- Test: `engine/test/explain.test.ts`

**Interfaces:**
- Consumes: `buildGraph`, `readFact` from Task 1.
- Produces: `explain(graph: FactGraph, path: string, maxDepth?: number): ExplainNode` where `ExplainNode = { path: string; value?: string; complete: boolean; children: ExplainNode[] }`. Built on `FactGraph.explainAndSolve` (see `js-factgraph-scala/src/typings/FactGraph.d.ts:52`) or, if that does not expose dependencies, on the dictionary's `Dependency` paths. Record which one in the handoff. CLI: `npx tsx src/cli.ts explain <persister.json> <factPath> [--depth N]` prints an indented tree.

- [ ] **Step 1: Write failing tests.** On ats-1, `explain(graph, '/taxableIncome', 1)` has children that include `/agi` and `/totalDeductions`, with values matching `readFact`. Every node in a depth-3 tree has `complete` set.
- [ ] **Step 2: Run tests.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run tests.** Expected: PASS. Include the CLI tree for `/taxableIncome --depth 2` in the handoff.

### Task 3: YAML input for one W-2 filer

**Files:**
- Create: `engine/src/input/schema.ts`, `engine/src/input/toPersister.ts`, `engine/input-mapping.md`
- Create: `engine/fixtures/synthetic/single-w2-60k.yaml`
- Modify: `engine/src/cli.ts` (accept `.yaml` wherever `.json` is accepted)
- Test: `engine/test/input.test.ts`

**Interfaces:**
- Produces:
  - `parseReturn(yamlText: string): ReturnInput` with validation errors that name the field.
  - `toPersister(input: ReturnInput): Record<string, unknown>`. Generates deterministic UUIDs (e.g. a v5 UUID from a fixed namespace plus the collection name and index), so outputs are stable across runs.
  - CLI: `npx tsx src/cli.ts persist <return.yaml>` prints the persister JSON.
- v0 schema, deliberately small:

  ```yaml
  taxYear: 2024
  filingStatus: single
  filer: { dateOfBirth: 1990-01-01, tin: "123456789" }
  w2s:
    - employer: Example Corp
      wages: 60000          # box 1
      federalWithholding: 7000  # box 2
      socialSecurityWages: 60000 # box 3
      medicareWages: 60000  # box 5
  ```

  `input-mapping.md` lists each YAML field → fact path → form line. It also lists every non-tax writable fact the graph needs to reach `/totalTax` (address, flow "isDone" flags, and so on), with the value the mapper fills in.

- [ ] **Step 1: Write failing tests.**
  - `single-w2-60k.yaml` gives `/agi` = `60000.00`, `/taxableIncome` = `45400.00` and `/tentativeTaxFromTaxableIncome` = `5219.00`. Hand check: the TY2024 tax table row 45,400–45,450 uses the $45,425 midpoint, so 1,160 + 12% × (45,425 − 11,600) = 5,219.
  - Missing `wages` → error mentioning `w2s[0].wages`.
  - `wages: "60,000"` → error.
  - The persister output has exactly two items in `/filers`: the primary with the YAML's details, and a secondary with only `isPrimaryFiler: false`.
  - Two runs give byte-identical JSON.
- [ ] **Step 2: Run tests.** Expected: FAIL.
- [ ] **Step 3: Implement.** Find the minimum writable facts that complete `/totalTax` by using Task 2's `explain` on incomplete nodes.
- [ ] **Step 4: Run tests.** Expected: PASS.

### Task 4: Scope audit of a high-income return

**Files:**
- Create: `engine/scripts/scope-audit.ts`
- Create: `engine/fixtures/synthetic/single-w2-400k.yaml` (wages 400,000; SS wages capped at the TY2024 wage base 168,600; Medicare wages 400,000; withholding 90,000)
- Create: `docs/audits/m1-scope-audit.md` (generated, committed; synthetic data only)
- Test: `engine/test/scope-audit.test.ts`

**Interfaces:**
- Consumes: Tasks 1–3.
- Produces: `npx tsx scripts/scope-audit.ts <return.yaml> > ../docs/audits/m1-scope-audit.md`. The report has these sections:
  1. Key results (`/agi`, `/taxableIncome`, `/totalTax`, `/totalPayments`, `/balanceDue` or `/dueRefund`), each with its completeness.
  2. Knockout and BlockSubmission facts that evaluate true, by path and module.
  3. **Stubs:** derived facts in the dependency closure of `/totalTax` whose formula is a single constant (no `Dependency`), listed with value and file:line.
  4. Facts in that closure that are incomplete.
  5. Uses of `Rational` multiplied into `Dollar` within the closure (candidate float-precision sites; see ARCHITECTURE.md, Engine), by path.
  6. Facts whose description says "OUT OF SCOPE" or "not supported".

- [ ] **Step 1: Write failing tests.** The audit of the 400k fixture lists at least one knockout related to Additional Medicare Tax (formW2s.xml). Its stub section includes `/qualifiedDividends` and `/wantsStandardDeduction`.
- [ ] **Step 2: Run tests.** Expected: FAIL.
- [ ] **Step 3: Implement** the script. The dependency closure walks `Dependency` paths from the parsed XML, resolving `module=` and `../` relative paths.
- [ ] **Step 4: Run tests** and generate the report. Expected: PASS, and the report is under 400 lines.

### Task 5 (Coordinator): Docs and PR

- [ ] Update `docs/ARCHITECTURE.md` "This fork's runtime" with the commands as built, and the explain mechanism chosen.
- [ ] Summarize the audit's findings for the owner. Add M2+ plan inputs (stubs to replace, knockouts to remove) to the design doc's roadmap notes.
- [ ] Log new judgment calls in `docs/DECISIONS.md`.
- [ ] Push the branch to Forgejo and open a PR.
