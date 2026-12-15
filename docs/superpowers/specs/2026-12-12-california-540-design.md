# California Form 540 layer: design (DRAFT)

Status: draft for owner review, 2026-12-12. Written before the FTB
sources were available, because ftb.ca.gov refuses automated fetches.
California rules below come from the Coordinator's general knowledge of
how Form 540 works, so every rule and every figure is marked **verify**
until it is checked against the owner-downloaded 2026 FTB instructions
in `private/sources/ftb/`. No CA dollar figure enters the engine without
a citation to those files. If TY2026 FTB figures are unpublished when
building starts, the build stops and reports (owner rule).

Decision D6 fixes the shape: CA rules live in the same fact dictionary
under a `/ca/` path prefix and read federal facts through module
exports, so one trace can follow a number from federal into California.

## Intent

Compute the owner's 2026 California resident return (Form 540) as a
check on the filing software:

- full-year CA resident, single, no dependents
- same inputs as the federal return, plus a few CA-only facts

Phase 4's OpenTaxSolver harness extends to OTS's CA 540 solver for an
independent check.

## How Form 540 is built (the model to verify)

Form 540 starts from **federal AGI** and adjusts it:

1. **Line 13: federal AGI**, read from the federal graph (`/agi`).
2. **Schedule CA (540) Part I:** subtractions (column B) and additions
   (column C) for items where California law differs from federal. The
   result is **CA AGI** (line 17).
3. **Deductions (line 18):** the larger of the CA standard deduction and
   CA itemized deductions (Schedule CA Part II). California does not
   follow the federal SALT cap or OBBBA's changes, and has its own
   high-income itemized limitation. **verify**
4. **CA taxable income (line 19)** → tax from the CA rate schedule
   (line 31). CA has its own tax table for lower incomes, possibly with
   a midpoint rule like the federal one. **verify**
5. **Exemption credits (line 32):** a personal exemption *credit*, not a
   deduction, that phases out above a federal-AGI threshold in steps per
   $2,500 of excess. **verify** the step size, amount and threshold.
6. **Behavioral Health (formerly Mental Health) Services Tax:** an extra
   1% on CA taxable income over $1,000,000. The $1,000,000 is statutory
   and not indexed. **verify** the current form line and name.
7. **Other taxes:** the 2.5% additional tax on the taxable part of
   nonqualified 529 distributions, in place of the federal 10%. **verify**
   CA AMT (Schedule P) if triggered; see open question Q5.
8. **Payments:** CA withholding (W-2 box 17), 2026 CA estimated payments
   (540-ES), and any credit of the prior-year overpayment.
9. **Estimated-tax safe harbor (Form 5805).**
   - **Required payment:** the lesser of 90% of current-year tax and
     100% of prior-year tax (110% if prior-year AGI exceeded $150,000).
   - **Over $1,000,000 CA AGI:** the prior-year option isn't available,
     so 90% of current-year tax is required. **verify**
   - **Installment split:** 30% / 40% / 0% / 30%, not the federal 25%
     each. **verify** the due dates.

## Schedule CA adjustments that apply to this filer

These are the ones the owner's inputs can trigger. Each needs its FTB
line reference and instruction text when building.

| Item | Federal treatment | CA treatment (verify) | Engine input |
|---|---|---|---|
| HSA deduction (Form 8889 line 13) | deductible | not deductible; add back | from federal |
| Employer/payroll HSA contributions (W-2 box 12 W) | excluded from wages | **taxable wages in CA**; add back | from W-2 |
| HSA earnings (interest, dividends, gains inside the account) | tax-free | **taxable in CA** each year | new: `ca.hsaEarnings`, from the custodian's December statement or transaction history (Form 5498-SA often arrives too late and isn't needed for this). If unavailable: `ca.hsaEarningsUnknown: true` → 0, with a warning that CA tax is understated by about the CA marginal rate × earnings |
| US Treasury interest (1099-INT box 3) | taxable | **exempt**; subtract | already captured |
| US savings bond interest (if redeemed) | taxable | **exempt**; subtract | box 3, same |
| Treasury share of fund dividends (bond funds' "US government obligations" %) | taxable as dividends | exempt only if the fund meets CA's 50% asset test; subtract the qualifying share | new: per 1099-DIV `ca.usGovernmentPercent` from the fund's year-end tax letter |
| Non-CA municipal bond interest (1099-INT box 8, 1099-DIV box 12) | tax-exempt | **taxable in CA**; add | new: per statement `ca.caMuniPercent` (CA-exempt share) from the fund's tax letter |
| Private activity bond interest | AMT item | follows the muni rule above | — |
| QBI / §199A deduction | below the line (not in AGI) | not allowed; but since CA starts from federal AGI, it never enters, so no adjustment is needed (the spec's "add back" is automatic) | — |
| Capital gains: 0/15/20/25/28% rates | preferential rates | **all taxed as ordinary income** at CA rates; no separate CA worksheet | — |
| Capital gain/loss amounts | federal Schedule D | usually the same. CA Schedule D (540) is needed only for basis or carryover differences. A CA capital loss carryover can differ from federal; **verify** for the owner | `carryoverIn.ca.capitalLoss` |
| RSU / ESPP basis | federal adjustments | normally identical basis; a difference arises mainly if any income was earned while a nonresident. **verify**; assume none for a full-year resident | — |
| 529 nonqualified earnings | taxable + 10% | taxable + **2.5%** | from federal M10 |
| Social Security, unemployment | — | out of scope (owner has none) | — |

**Input rules for bond and Treasury income.** Amounts are copied, in
dollars, from the broker's composite 1099 supplemental pages or the
fund's year-end tax letter into the private input file. Nothing is
recomputed from percentages.

- **Municipal bond fund or ETF (1099-DIV).** Box 12 is exempt-interest
  dividends; box 13, a subset, is private activity bond interest. Per
  statement, `ca.caExemptInterestDividends` is the California-source
  dollars from the broker's tax-exempt-income-by-state breakdown. Box 12
  minus that amount is a CA addition. **verify** the 50% CA-bond test
  and whether box 13 is a CA Schedule P item.
- **Treasuries held directly (1099-INT box 3).** The interest is a CA
  subtraction, net of the Treasury bond premium in box 12. No new input.
  Gains on Treasuries sold before maturity go to Schedule D and are
  CA-taxable; only interest is exempt.
- **Treasury or government bond fund (1099-DIV).** Per statement,
  `ca.usGovernmentInterestDividends` (dollars) and
  `ca.fundMeetsUsGovernmentTest` (boolean), from the fund's tax letter,
  which usually states CA eligibility. Only if true is the amount a CA
  subtraction. If the field is missing, the engine errors instead of
  guessing.

Federal items CA treats the same, so they need no adjustment
(**verify**): wages, ordinary dividends, interest other than the above,
wash sales, the $3,000 capital loss limit, 1099-R taxable amounts (the
owner expects none).

## CA itemized deductions (Schedule CA Part II), which differ most

**verify all:**

- **State income tax:** not deductible on the CA return. This is the
  big one; CA withholding and estimates drop out.
- **Real estate and personal property taxes:** deductible with **no**
  $10,000 or $40,400 cap. CA did not conform to the federal SALT cap.
  The owner currently has no property tax, but CA vehicle license fees
  may count as personal property tax.
- **Mortgage interest:** CA keeps the $1,000,000 acquisition-debt limit.
  The owner has none.
- **Charitable gifts:** CA's AGI limits may differ (CA may cap cash
  gifts at 50% of AGI rather than the federal 60%), and there's no 0.5%
  floor, because CA conforms to the IRC as of 1/1/2025. That matters for
  the DAF plan: CA carryovers can differ from federal ones, so the
  carryover file needs a separate CA section.
- **Miscellaneous itemized deductions** (2%-of-AGI floor). CA still
  allows these; federal suspended them. There's no input for now (not
  needed for this filer; see private notes). Add one only if a
  deductible expense, such as advisory fees, appears.
- **High-income itemized limitation:** a Pease-style reduction above a
  federal-AGI threshold. The owner's income is likely above it.

## Architecture

- **Modules** (new, all paths under `/ca/`):
  - `caForm540.xml`: lines 13–115
  - `caScheduleCA.xml`: Part I adjustments, Part II itemized
  - `caTax.xml`: rate schedule, tax table rule, exemption credits,
    Behavioral Health Services Tax
  - `ca5805.xml`: estimated-tax safe harbor
  - `caYearConstants.xml` (TY2024 base) plus overlays
    `engine/years/<year>/caYearConstants.xml` (J9), every figure cited
    to an FTB document
- **Federal → CA boundary:** CA modules read federal facts only through
  `<Export downstreamFacts="true"/>`, enforced by DF's module verifier.
  Nothing federal reads `/ca/`.
- **Inputs:** a top-level `ca:` YAML block for CA-only facts (HSA
  earnings, fund tax-letter percentages, advisory fees, CA estimated
  payments, CA prior-year tax and AGI). The rest come from existing
  inputs.
- **Outputs:** `eval` facts `/ca/form540Line*`. The carryover file gains
  a `ca:` section (capital loss, charitable carryovers by CA category,
  prior-year CA tax and AGI for Form 5805).
- **Cross-check:** OTS's `taxsolve_CA_540_2025` is already built (J15).
  The harness gains a CA pass that reads the federal OTS output, as OTS
  itself does.

## Milestones (each reviewed like the federal ones)

| # | Milestone | Acceptance |
|---|---|---|
| P3.0 | Owner downloads FTB sources; Coordinator extracts and cites every figure; **stop if 2026 figures are unpublished** | figure table with citations |
| P3.1 | Skeleton: Form 540 lines 13–19 with CA standard deduction; no adjustments | W-2-only return hand-checked |
| P3.2 | Schedule CA Part I adjustments in the table above | one test per row |
| P3.3 | Rate schedule and tax table rule, ★ exemption credit phase-out, ★ Behavioral Health Services Tax | hand-computed brackets and boundaries |
| P3.4 | Schedule CA Part II itemized (no state tax, no SALT cap, miscellaneous 2% items, CA charitable limits, high-income limitation) | FTB worksheet examples |
| P3.5 | CA Schedule D (only if a basis or carryover difference exists), 529 2.5% tax | |
| P3.6 | Form 5805 safe harbor, including the $1M rule and the 30/40/0/30 split | hand-computed |
| P3.7 | CA carryover section | round trip |
| P3.8 | OTS CA 540 cross-check, on TY2025 first | 0 mismatches or adjudicated |
| (opt.) | Schedule P (CA AMT), if Q5 says it could apply | |

## Open questions for the owner

1. **FTB downloads.** Please save into `private/sources/ftb/`:
   - the 2026 Form 540 and instructions
   - Schedule CA (540) and its instructions
   - the 2026 tax rate schedules
   - Form 540-ES
   - Form 5805 and instructions
   - Schedule P (540) and instructions

   Also the 2025 versions of the same, for the OTS cross-check.
2. ~~Bond fund tax letters~~. Answered 2026-12-15: the needed breakdowns
   exist. Details are kept in private notes. Still needed at P5: the
   government fund's CA 50%-test statement.
3. ~~Investment advisory fees~~. Answered 2026-12-15 (private notes):
   no input needed.
4. ~~HSA earnings~~. Answered 2026-12-15 (private notes): use
   `ca.hsaEarnings` when available, else `ca.hsaEarningsUnknown: true`
   with the understatement warning.
5. **CA AMT (Schedule P).** It mostly matters with large preference
   items. With CA's own rules it's probably not triggered for you, but
   the build will check rather than assume.
