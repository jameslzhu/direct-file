# TY2024 single-filer YAML mapping

`persist` writes a JSON object with a `facts` map. The CLI accepts that
object or the original YAML in `eval` and `explain`. Each `#id` below
represents a UUIDv5 derived from a fixed namespace, the Direct File
collection path and the zero-based item index.

| YAML field | Direct File fact | Form location |
| --- | --- | --- |
| `taxYear` | `/taxYear` is set by the TY2024 dictionary. The parser requires `2024`. | Form 1040 tax year |
| `filingStatus` | `/filingStatus` | Form 1040 filing status |
| `filer.dateOfBirth` | `/filers/#id/dateOfBirth` | Date of birth for age-based calculations, with no separate Form 1040 line |
| `filer.tin` | `/filers/#id/tin` | Form 1040 taxpayer SSN and Form W-2 Box a |
| `w2s[].employer` | `/formW2s/#id/employerName` | Form W-2 Box c, employer name |
| `w2s[].wages` | `/formW2s/#id/writableWages` | Form W-2 Box 1, carried to Form 1040 line 1a |
| `w2s[].federalWithholding` | `/formW2s/#id/writableFederalWithholding` | Form W-2 Box 2, carried to Form 1040 line 25a |
| `w2s[].socialSecurityWages` | `/formW2s/#id/writableOasdiWages` | Form W-2 Box 3 |
| `w2s[].medicareWages` | `/formW2s/#id/writableMedicareWages` | Form W-2 Box 5 |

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

## Answers

`answers` is optional. The CLI prints each omitted answer and its default
to stderr when reading YAML. Addresses and flow completion flags can
remain unset.

| YAML field | Direct File fact | Default | Effect |
| --- | --- | --- | --- |
| `answers.canBeClaimed` | `/filers/#primary/canBeClaimed` | `false` | Indicates whether someone else can claim the filer as a dependent |
| `answers.isBlind` | `/filers/#primary/isBlind` | `false` | Supplies the blindness answer for the additional standard deduction |
| `answers.hasForeignAccounts` | `/hasForeignAccounts` | `false` | Supplies the foreign account answer for Schedule B and scope checks |
| `answers.isForeignTrustsGrantor` | `/isForeignTrustsGrantor` | `false` | Supplies the foreign trust grantor answer for Schedule B and scope checks |
| `answers.hasForeignTrustsTransactions` | `/hasForeignTrustsTransactions` | `false` | Supplies the foreign trust transaction answer for Schedule B and scope checks |
| `answers.hadStudentLoanInterestPayments` | `/hadStudentLoanInterestPayments` | `false` | Supplies the eligibility answer for the student loan interest adjustment |
| `answers.hasCdccCarryoverAmountFromPriorTaxYear` | `/hasCdccCarryoverAmountFromPriorTaxYear` | `false` | Supplies the prior-year dependent care benefits carryover answer |
| `answers.wasK12Educators` | `/wasK12Educators` | `neither` | Accepts `neither` or `tpDid` for the educator expense adjustment |
| `answers.hasInterestReports` | `/interestReports` | `false` | Persists an empty interest statement collection. `true` is unsupported |
| `answers.hasForm1099Gs` | `/form1099Gs` | `false` | Persists an empty unemployment statement collection. `true` is unsupported |
| `answers.hasSocialSecurityReports` | `/socialSecurityReports` | `false` | Persists an empty Social Security benefit statement collection. `true` is unsupported |
| `answers.hasFamilyAndHousehold` | `/familyAndHousehold` | `false` | Persists an empty household member collection. `true` is unsupported |
