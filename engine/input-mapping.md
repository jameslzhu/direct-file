# TY2024, TY2025, and TY2026 single-filer YAML mapping

`persist` writes a JSON object with a `facts` map, for debugging. It runs
only the YAML checks, not `checkScope`, so it also prints returns the engine
would refuse. `eval`,
`explain` and `carryover` take only the YAML. Each `#id` below
represents a UUIDv5 derived from a fixed namespace, the Direct File
collection path and the zero-based item index.

| YAML field | Direct File fact | Form location |
| --- | --- | --- |
| `taxYear` | `/taxYear` comes from the selected year dictionary. The graph year must match the YAML year. The parser accepts `2024`, `2025`, and `2026`. | Form 1040 tax year |
| `filingStatus` | `/filingStatus` | Form 1040 filing status |
| `electToItemize` | `/electToItemize` | Schedule A election checkbox. Set to `true` to itemize regardless of the standard deduction comparison. Form 1040 line 12f is then zero in TY2026. |
| `filer.dateOfBirth` | `/filers/#id/dateOfBirth` | Date of birth for age-based calculations, with no separate Form 1040 line |
| `filer.tin` | `/filers/#id/tin` | Form 1040 taxpayer SSN and Form W-2 Box a |
| `w2s[].employer` | `/formW2s/#id/employerName` | Form W-2 Box c, employer name |
| `w2s[].wages` | `/formW2s/#id/writableWages` | Form W-2 Box 1, carried to Form 1040 line 1a |
| `w2s[].federalWithholding` | `/formW2s/#id/writableFederalWithholding` | Form W-2 Box 2, carried to Form 1040 line 25a |
| `w2s[].socialSecurityWages` | `/formW2s/#id/writableOasdiWages` | Form W-2 Box 3 |
| `w2s[].medicareWages` | `/formW2s/#id/writableMedicareWages` | Form W-2 Box 5 |
| `w2s[].medicareWithheld` | `/formW2s/#id/writableMedicareWithholding` | Form W-2 Box 6, used by Form 8959 to calculate additional withholding for Form 1040 line 25c |
| Headless default | `/flowHasSeenDeductions` = `true` | Satisfies the UI gate in `/deductionsSectionComplete` because the headless engine has no deductions screen |

Box 6 is required when Box 5 is positive. If Box 5 is zero, omitted Box 6
defaults to zero.

## Investment income

Both statement lists are optional and default to empty. Each statement needs
a payer. Omitted dollar boxes default to zero. Report dollar amounts with up
to two decimal places and the FATCA checkbox as a boolean.

| YAML field | Direct File fact | Form location or treatment |
| --- | --- | --- |
| `form1099Ints[].payer` | `/interestReports/#id/payer` | Form 1099-INT payer name |
| `form1099Ints[].interest` | `/interestReports/#id/writable1099Amount` | Box 1, Form 1040 line 2b |
| `form1099Ints[].earlyWithdrawalPenalty` | `/interestReports/#id/writableEarlyWithdrawlPenaltyAmount` | Box 2, penalty adjustment outside scope |
| `form1099Ints[].treasuryInterest` | `/interestReports/#id/writableInterestOnGovernmentBonds` | Box 3, Form 1040 line 2b |
| `form1099Ints[].federalWithholding` | `/interestReports/#id/writableTaxWithheld` | Box 4, Form 1040 line 25b |
| `form1099Ints[].foreignTaxPaid` | `/interestReports/#id/writableForeignTaxPaid` | Box 6, included in the Schedule 3 line 1 credit under the election |
| `form1099Ints[].taxExemptInterest` | `/interestReports/#id/writableTaxExemptInterest` | Box 8, Form 1040 line 2a |
| `form1099Ints[].privateActivityBondInterest` | `/interestReports/#id/writableSpecifiedPrivateActivityBondInterest` | Box 9, at most box 8 on each statement, carried to Form 6251 line 2g |
| `form1099Divs[].payer` | `/form1099Divs/#id/payer` | Form 1099-DIV payer name |
| `form1099Divs[].ordinaryDividends` | `/form1099Divs/#id/writableOrdinaryDividends` | Box 1a, Form 1040 line 3b |
| `form1099Divs[].qualifiedDividends` | `/form1099Divs/#id/writableQualifiedDividends` | Box 1b, part of box 1a, Form 1040 line 3a |
| `form1099Divs[].capitalGainDistributions` | `/form1099Divs/#id/writableCapitalGainDistributions` | Box 2a, Form 1040 line 7 when Schedule D is unnecessary |
| `form1099Divs[].unrecapturedSection1250Gain` | `/form1099Divs/#id/writableUnrecapturedSection1250Gain` | Box 2b, part of box 2a, feeds Schedule D line 19 |
| `form1099Divs[].section1202Gain` | | Box 2c, positive values error |
| `form1099Divs[].collectiblesGain` | `/form1099Divs/#id/writableCollectiblesGain` | Box 2d, part of box 2a, feeds Schedule D line 18 |
| `form1099Divs[].nondividendDistributions` | `/form1099Divs/#id/writableNondividendDistributions` | Box 3 portion within remaining basis. A positive amount requires `nondividendDistributionsWithinBasis: true` on the same item. |
| `form1099Divs[].federalWithholding` | `/form1099Divs/#id/writableFederalWithholding` | Box 4, Form 1040 line 25b. Defaults to zero |
| `form1099Divs[].section199ADividends` | `/form1099Divs/#id/writableSection199ADividends` | Box 5, part of box 1a, feeds Form 8995 or 8995-A and the Form 1040 QBI deduction |
| `form1099Divs[].foreignTaxPaid` | `/form1099Divs/#id/writableForeignTaxPaid` | Box 7, included in the Schedule 3 line 1 credit under the election |
| `form1099Divs[].cashLiquidation` | | Box 9, positive values error |
| `form1099Divs[].noncashLiquidation` | | Box 10, positive values error |
| `form1099Divs[].fatcaFilingRequired` | `/form1099Divs/#id/writableFatcaFilingRequired` | Box 11, defaults to false. A checked box gives a Form 8938 scope error |
| `form1099Divs[].exemptInterestDividends` | `/form1099Divs/#id/writableExemptInterestDividends` | Box 12, Form 1040 line 2a |
| `form1099Divs[].privateActivityBondInterestDividends` | `/form1099Divs/#id/writablePrivateActivityBondInterestDividends` | Box 13, at most box 12 on each statement, carried to Form 6251 line 2g |

Each interest item is linked to the primary filer and marked as a 1099.
`/hasInterestReports` is derived from the list. YAML rejects `answers.hasInterestReports`.
YAML rejects box 1b or box 5 above box 1a, and boxes 2b and 2d
together above box 2a. The engine treats reported box 5 dividends as
meeting the holding-period requirement. YAML rejects potential Form 8615
cases when the filer is under 24 on December 31 and their taxable interest,
ordinary dividends and net capital gains together exceed the tax
year's threshold. The guard applies regardless of student status or support.

Reduce the shares' basis by the nontaxable portion of box 3. Enter any
excess over remaining basis in `otherSales`, using the excess as `proceeds`,
`reportedBasis: null`, and `correctBasis: 0`. Use the actual acquisition
date and holding `term` and the distribution date as `dateSold`. The
engine assigns Form 8949 box C for short-term or box F for long-term lots
without a broker statement. [IRS Publication 550](https://www.irs.gov/publications/p550)

## Capital sales and carryovers

`form1099Bs`, `otherSales` and `carryoverIn` are optional. Each 1099-B
has a broker name and a `lots` sequence. Each entry in `otherSales` is
a lot without a broker statement. Both lists map to one `/form8949Lots`
collection, with broker lots first.

| YAML field | Direct File fact | Form location or treatment |
| --- | --- | --- |
| `form1099Bs[].broker` | `/form8949Lots/#id/broker` | Broker name |
| Lot `description` | `/form8949Lots/#id/description` | Form 8949 column (a) |
| Lot `dateAcquired` | `/form8949Lots/#id/dateAcquired` | Column (b), YYYY-MM-DD or `various` |
| Lot `dateSold` | `/form8949Lots/#id/dateSold` | Column (c), YYYY-MM-DD in the return's tax year |
| Lot `proceeds` | `/form8949Lots/#id/proceeds` | Form 1099-B box 1d |
| Lot `reportedBasis` | `/form8949Lots/#id/reportedBasis` | Box 1e. Use `null` with `correctBasis` when no basis was reported |
| Lot `accruedMarketDiscount` | `/form8949Lots/#id/accruedMarketDiscount` | Box 1f, defaults to zero. Positive amounts are unsupported |
| Lot `washSaleDisallowed` | `/form8949Lots/#id/washSaleDisallowed` | Box 1g, defaults to zero. Must fit within the loss after basis and expenses |
| Lot `term` | `/form8949Lots/#id/isLongTerm` | Required `short` or `long`, including when box 2 is blank |
| Lot `basisReportedToIrs` | `/form8949Lots/#id/basisReportedToIrs` | Box 12, required boolean for broker lots. False for other sales |
| Lot `collectible` | `/form8949Lots/#id/collectible` | Defaults to false. Long-term collectible gains and losses feed Schedule D line 18 |
| Lot `correctBasis` | `/form8949Lots/#id/correctBasis` | Optional corrected or taxpayer-provided basis |
| Lot `sellingExpenses` | `/form8949Lots/#id/sellingExpenses` | Expenses absent from broker proceeds or basis, defaults to zero |
| `carryoverIn.capitalLoss.shortTerm` | `/priorShortTermCapitalLoss` | Schedule D line 6, supply a positive loss amount. Defaults to zero |
| `carryoverIn.capitalLoss.longTerm` | `/priorLongTermCapitalLoss` | Schedule D line 14, supply a positive loss amount. Defaults to zero |

Form 8949 column (e) uses corrected noncovered basis. For covered lots the
reported basis stays in column (e) and the correction goes into column (g).
`/form8949Lots/#id/columnG` holds the reportable adjustment for column (g).

`eval` warns when a lot's dates suggest a different holding period from the
supplied term. Wash-sale tacking and inheritance can legitimately affect the
holding period. The supplied term still controls the calculation.

Schedule D nets short- and long-term gains before carrying the net gain or
limited deductible loss to Form 1040 line 7. The engine derives
`/shortTermCapitalLossCarryover` and `/longTermCapitalLossCarryover` for the
next tax year.

When Schedule D shows both a net long-term gain and an overall net gain,
positive amounts on line 18 or 19 select the Schedule D Tax Worksheet.
Otherwise, qualified dividends and eligible net long-term gains use the
Qualified Dividends and Capital Gain Tax Worksheet. Returns with no
preferential income use ordinary tax.

## Year-to-year carryover files

Run this command from `engine/` to export a completed YAML return's carryovers.

```sh
mkdir -p ../private
npx tsx src/cli.ts carryover ../private/return.yaml > ../private/carryover-out.yaml
```

Copy the generated mapping under `carryoverIn:` in the next year's YAML,
indenting it one level. `schemaVersion` must be `1` and `fromTaxYear` must be
one less than the return's `taxYear`. The return year must be supported by the
engine. The earlier flat inputs (`shortTermCapitalLoss`, `priorYearTax` and so on) are no longer accepted.

| Version 1 field | Treatment |
| --- | --- |
| `capitalLoss.shortTerm`, `capitalLoss.longTerm` | Positive balances from the Capital Loss Carryover Worksheet. They feed `/priorShortTermCapitalLoss` and `/priorLongTermCapitalLoss` for Schedule D lines 6 and 14. |
| `charitable[]` | Each entry gives `category` (`cash60`, `other50`, or `capitalGain30`), original `contributionYear`, and `amount`. Eligible entries feed `/charitableCarryovers` and deductible amounts go to Schedule A line 14. |
| `priorYear.tax`, `priorYear.agi`, `priorYear.returnStatus` | Map to the Form 2210 facts below. Export assumes a full-year filed return and records tax before the 110% multiplier. If tax is zero, add `priorYear.citizenOrResidentAllPriorYear` before importing so the engine can determine eligibility for the zero-tax exception. |
| `afterTax401kBasis` | Optional plan basis copied from the return's `afterTax401kBasisYearEnd`. Use the current year-end plan statement for each export and report basis per distribution for any rollovers. |
| `iraBasisAdded` | After-tax amounts rolled to traditional IRAs during the export year. Keep the annual files for Form 8606 records. |
| `notes` | Expired charity balances and warnings, including the HSA last-month rule testing-period end date when it applies. Notes from the prior-year input are displayed on stderr. |

In a year without the 0.5% floor, Schedule A uses current-year gifts first
within each category and then applies the available deduction to eligible
carryovers, oldest first. Unused balances keep their original contribution
year and expire after their fifth eligible year. In 0.5%-floor years, the
engine includes eligible carryovers in the floor calculation under T13 and
warns when the floor reduces a carryover. The engine rejects eligible
charitable carryovers in years that use the standard deduction.
[IRS Publication 526](https://www.irs.gov/publications/p526)

The engine reports and skips expired entries in YAML.

The file covers federal carryovers in scope. State carryovers and the
Form 8801 AMT credit are outside scope. The modeled AMT preference items
do not generate that credit.

## HSA coverage

When `hsa.monthsCovered` is 12, omit `hsa.coveredOnDecember1` or set it to
`true`. With partial-year coverage, enter the actual December 1 status.

## Employer-plan rollovers and 529 distributions

Each `retirementDistributions` item groups disbursements made as one distribution
under Notice 2014-54. Report the gross and the plan's pretax amount or after-tax
basis. The optional `taxableAmount` (Form 1099-R box 2a) must agree with the
item's computed taxable amount. For a sole direct Roth conversion, box 2a can
supply the pretax amount when pretax and basis are unavailable.

| YAML field | Direct File fact or treatment |
| --- | --- |
| `retirementDistributions[].date` | Required distribution date in `YYYY-MM-DD` within the return year. The engine compares it with the 59-and-a-half birthday calculated from `filer.dateOfBirth`. |
| `retirementDistributions[].federalWithholding` | Form 1099-R box 4, carried to Form 1040 line 25b. Enter the reported amount, including zero, for a 60-day rollover or cash destination, or whenever pretax cash remains. |
| `retirementDistributions[].destinations[].account` | `traditionalIra`, `rothIra`, `plan`, or `cash`. For a direct in-plan Roth conversion, use `account: plan` with `roth: true`. |
| `retirementDistributions[].destinations[].kind` | `direct` or `sixtyDay` for a rollover. Omit for cash. |
| `form1099Qs[].gross`, `earnings`, `basis` | Form 1099-Q boxes 1, 2, and 3. |
| `qualifiedEducationExpenses` | Annual adjusted qualified education expenses computed by the filer for the single beneficiary of all supplied Forms 1099-Q. Required with statements, including when zero. |

Pretax fills direct rollovers first, then 60-day rollovers. Within each
group, the order is employer plans, traditional IRAs, and Roth destinations.
After-tax amounts can enter an employer plan only by direct rollover. Use an
employer plan that separately accounts for after-tax contributions when they
are transferred there. Pretax cash before age 59½ or with code 1 requires
Form 5329 Part I and is outside scope. The `eval` command warns when a
traditional IRA rollover creates basis to track for later Form 8606 reporting.

For the 529 calculation, the graph compares the beneficiary's annual adjusted
expenses with total gross distributions, applies the resulting nonqualified
fraction to total earnings, and uses the same fraction for each statement's
display. The engine rounds aggregate taxable earnings directly to whole
dollars for Schedule 1 and Form 5329 Part II.

## Assumptions

For the foreign tax credit election, the engine assumes all foreign-source
income is passive, all income and taxes are reported on Form 1099 payee
statements, holding-period requirements are met, the taxes were legally
owed, and the filer does not file Form 4563.

The engine checks only the election's dollar limit across Form 1099-INT
box 6 and Form 1099-DIV box 7 (`checkScope` reads `/foreignTaxCreditRequiresForm1116`). The limit is $300 for single filers and $600
for joint filers in the graph. Above the limit, Form 1116 is required.
Schedule 3 line 1 then caps the eligible credit at Form 1040 line 16.
Schedule 2 line 1a is zero in scope.

## Filers and wages

The mapper creates both filer items, as the Direct File backend does.
The secondary item lets `/secondaryFilerWages` sum an empty set of W-2s.
`/employerIncomeSubtotal` reads both filers' wages.

| Writable fact | Value |
| --- | --- |
| `/filers` | A collection containing the primary UUID followed by the secondary UUID |
| `/filers/#primary/isPrimaryFiler` | `true` |
| `/filers/#secondary/isPrimaryFiler` | `false`, the secondary item's only writable value |
| `/formW2s` | A collection of W-2 UUIDs in YAML order |
| `/formW2s/#id/filer` | A reference to the primary filer UUID |

## Schedule A

The Schedule A lists, standalone tax amounts, and W-2 state withholding are
optional. The lists map to `/stateEstimatedPayments`, `/mortgages`, and
`/charitableCash` and default to empty. Enter dollar amounts with up to two
decimal places and dates in `YYYY-MM-DD` format.

| YAML field | Direct File fact | Form location or treatment |
| --- | --- | --- |
| `w2s[].stateWithholding` | `/formW2s/#id/writableStateWithholding` | Form W-2 box 17, Schedule A line 5a |
| `stateEstimatedPayments[].date` | `/stateEstimatedPayments/#id/date` | Required actual payment date. Only payments made in the return year count on line 5a |
| `stateEstimatedPayments[].amount` | `/stateEstimatedPayments/#id/amount` | Required state estimated tax payment amount, line 5a |
| `priorYearStateBalancePaid` | `/priorYearStateBalancePaid` | Prior-year state return balance paid during the return year, line 5a |
| `realEstateTaxes` | `/realEstateTaxes` | Deductible real estate taxes paid, line 5b |
| `personalPropertyTaxes` | `/personalPropertyTaxes` | Deductible personal property taxes paid, line 5c |
| `mortgages[].interest` | `/mortgages/#id/interest` | Form 1098 box 1, line 8a. Defaults to zero |
| `mortgages[].points` | `/mortgages/#id/points` | Deductible points from Form 1098 box 6, line 8a. Defaults to zero |
| `mortgages[].outstandingPrincipal` | `/mortgages/#id/outstandingPrincipal` | Required Form 1098 box 2 balance for the line 8a debt limit |
| `mortgages[].originationDate` | `/mortgages/#id/originationDate` | Required Form 1098 box 3 date for the line 8a debt limit |
| `mortgages[].mortgageInsurancePremiums` | | Form 1098 box 5, line 8d. A positive amount triggers an error |
| `charitableCash[].organization` | `/charitableCash/#id/organization` | Required recipient name for the cash gift on line 11 |
| `charitableCash[].amount` | `/charitableCash/#id/amount` | Required cash gift amount, line 11 |
| `charitableCash[].type` | `/charitableCash/#id/isDonorAdvisedFund` | Required `public` or `daf`. Both count on line 11 when itemizing. Only `public` counts toward TY2026 Form 1040 line 12f |

Sum multiple box 17 rows on the same W-2 into that W-2's `stateWithholding`.
For a TY2026 return, record a January 2026 payment of Q4 2025 estimated tax
only in `stateEstimatedPayments`, using its actual payment date.

Report only acquisition debt on a main or second home. Cash-out refinance
and home-equity debt for other uses are outside scope. The engine measures
debt using Form 1098 box 2, the balance on January 1 or at origination, and
applies the debt limit using the reported origination dates.

Use `public` only for eligible public charities. Section 509(a)(3) supporting
organizations and private foundations have no supported YAML type. Use `daf`
for gifts to donor-advised funds.

Schedule A excludes local income tax (W-2 box 19), state tax withheld on Forms
1099, mortgage insurance premiums (Form 1098 box 5, Schedule A line 8d), medical
expenses, investment interest, and the sales-tax election.

## Federal estimated payments and Form 2210

| YAML field | Direct File fact | Form location or treatment |
| --- | --- | --- |
| `federalEstimatedPayments[].date` | `/federalEstimatedPayments/#id/date` | Actual payment date in `YYYY-MM-DD` format. Enter dates from January 1 of the return year through the return's due date (April 15 of the next year), inclusive. A payment after the fourth-installment due date still counts on line 26, and Form 2210 treats it as late. |
| `federalEstimatedPayments[].amount` | `/federalEstimatedPayments/#id/amount` | Federal estimated tax payment designated for the return year, with up to two decimal places. |
| `carryoverIn.priorYear.tax` | `/priorYearTax` | Prior-year tax calculated under the Form 2210 line 8 instructions. Required with `filedFullYear`. With `notRequiredToFile`, omit it or enter zero. |
| `carryoverIn.priorYear.agi` | `/priorYearAgi` | Adjusted gross income from the prior year's Form 1040 (line 11a for TY2025). Required with `filedFullYear`. |
| `carryoverIn.priorYear.returnStatus` | `/priorYearReturnFiledFullYear`, `/priorYearFullYearWithNoFilingRequirement` | Required to evaluate Form 2210 or supply prior-year tax. Use `filedFullYear` for a filed 12-month return, `notRequiredToFile` for a full prior year with no filing requirement, or `notFiledOrShortYear` for a short year or an unfiled required return. The latter two statuses skip line 8. Line 9 uses line 5 unless the zero-liability exception applies. |
| `carryoverIn.priorYear.citizenOrResidentAllPriorYear` | `/citizenOrResidentAllPriorYear` | Required boolean when prior-year tax is zero. The zero-liability exception requires a full 12-month prior year with status `filedFullYear` or `notRequiredToFile`, and U.S. citizenship or resident alien status for the entire prior year. |
| `returnFiledAndPaidDate` | `/returnFiledAndPaidDate` | Optional date after December 31 of the return year by which you both filed the return and paid the full balance. For TY2026, a date on or before February 1, 2027 waives the fourth-installment penalty. Line 17 still reports the shortfall. |

Record a TY2025 overpayment applied to TY2026 as a federal estimated payment
dated April 15, 2026. If the payment that generated the overpayment was made
after April 15, use its actual date. Report a payment after the return's due date with an extension
or the return. The engine does not support those payments.

For manual entry, calculate `priorYear.tax` using the prior
Form 1040 line 22 and add the applicable Schedule 2 amounts listed in the
Form 2210 line 8 instructions. The TY2025 instructions list lines 4, 8
(additional tax on distributions), 9 (subject to the household employment
tax exception), 10, 11, 12, 14, 15, 16, 17a, 17c through 17j, 17l, 17z,
and 19. Subtract the listed refundable credits and enter zero if the result
is negative. Supply this amount before applying the 110% multiplier.
[IRS Instructions for Form 2210](https://www.irs.gov/instructions/i2210)

## Answers

`answers` is optional. The CLI prints each omitted answer and its default
to stderr when reading YAML. Addresses and flow completion flags can
remain unset.

When `federalEstimatedPayments` has entries, the CLI also reports the
assumed answer `paidEstimatedTaxesOrFromLastYearUnderDifferentName: false`.

| YAML field | Direct File fact | Default | Effect |
| --- | --- | --- | --- |
| `answers.canBeClaimed` | `/filers/#primary/canBeClaimed` | `false` | Indicates whether someone else can claim the filer as a dependent |
| `answers.isBlind` | `/filers/#primary/isBlind` | `false` | Supplies the blindness answer for the additional standard deduction |
| `answers.isStudent` | `/filers/#primary/isStudent` | `false` | Supplies the Saver's Credit student answer. `true` is unsupported |
| `answers.hasForeignAccounts` | `/hasForeignAccounts` | `false` | Supplies the foreign account answer for Schedule B and scope checks |
| `answers.isForeignTrustsGrantor` | `/isForeignTrustsGrantor` | `false` | Supplies the foreign trust grantor answer for Schedule B and scope checks |
| `answers.hasForeignTrustsTransactions` | `/hasForeignTrustsTransactions` | `false` | Supplies the foreign trust transaction answer for Schedule B and scope checks |
| `answers.hadStudentLoanInterestPayments` | `/hadStudentLoanInterestPayments` | `false` | Supplies the eligibility answer for the student loan interest adjustment |
| `answers.hasCdccCarryoverAmountFromPriorTaxYear` | `/hasCdccCarryoverAmountFromPriorTaxYear` | `false` | Supplies the prior-year dependent care benefits carryover answer |
| `answers.wasK12Educators` | `/wasK12Educators` | `neither` | Accepts `neither` or `tpDid` for the educator expense adjustment |
| `answers.hasForm1099Gs` | `/form1099Gs` | `false` | Persists an empty unemployment statement collection. `true` is unsupported |
| `answers.hasSocialSecurityReports` | `/socialSecurityReports` | `false` | Persists an empty Social Security benefit statement collection. `true` is unsupported |
| `answers.hasFamilyAndHousehold` | `/familyAndHousehold` | `false` | Persists an empty household member collection. `true` is unsupported |

For YAML returns, the Saver's Credit always computes to zero because the
engine has no inputs for W-2 box 12 code D, E, or G deferrals or for IRA or
ABLE contributions. This can overstate tax for a low-income filer who made
eligible contributions.

## Scope checks

The engine discovers Direct File submission checks by their submission
markers and knockout names, and includes the terms of `/flowIsKnockedOut`.
A discovered check reachable from `/flowIsKnockedOut` is classified as
`tax-scope`. Other discovered checks are classified as `ui`, including
flow completeness and missing display fields. `eval --verbose` lists the unresolved tax-scope checks.

`eval` and `carryover` stop with an error naming each tax-scope check that
fires (exit status 1, no values or carryover YAML), and the aggregate
`/flowIsKnockedOut` appears in the list. `explain` prints the same names as a
warning and continues. `eval` prints a count of unresolved tax-scope checks
and lists their paths with `--verbose`. It also warns whenever `/totalTax` is
incomplete and names `/totalTaxIsIncomplete` when the submission check fires.

After the graph is built, `checkScope` rejects returns the engine cannot
compute: the Schedule A mortgage limit, charitable carryovers in a
standard-deduction year, a line 9b override without itemizing, unsupported
Form 1099-R cases, excess HSA contributions, foreign tax above the election
limit, Form 8615, and potential Earned Income Tax Credit (EITC) returns.
The EITC check rejects returns whose AGI and earned income are both below
the year's completed phaseout for a nonjoint filer with no qualifying children.

Schedule A scope checks raise errors for the following facts.

| Fact | Error |
| --- | --- |
| `/scheduleAMortgageLimitExceeded` | Mortgage interest with acquisition debt above the limit requires the Publication 936 worksheet and is not supported |

For cash gifts subject to the 60% limit, Schedule A limits the deduction
and tracks the eligible excess as a charitable carryover.
