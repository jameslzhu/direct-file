# M14 OpenTaxSolver differential audit

All 12 synthetic TY2025 single-filer scenarios match on mapped lines after correcting three harness mappings. The comparison used OpenTaxSolver 2025 23.07 and engine revision `859de45` with the Task 2 fixture and harness changes. The engine's tax rules and computation code were unchanged.

## Scenario summary

Counts come from `ots-diff`. A line counts as a match within $1, except Form 2210 line 5, which uses a $0.01 tolerance. Unmapped counts are parsed OTS line labels without an applicable engine mapping. These include worksheet details and intentionally blank form cells.

| Scenario fixture | Matched | Mismatched | Unmapped |
| --- | ---: | ---: | ---: |
| `01-baseline-60k.yaml` | 78 | 0 | 145 |
| `02-additional-medicare.yaml` | 78 | 0 | 154 |
| `03-rsu-espp.yaml` | 87 | 0 | 182 |
| `04-wash-sale-gold.yaml` | 87 | 0 | 178 |
| `05-collectibles-qualified-dividends.yaml` | 89 | 0 | 209 |
| `06-reit-treasury-interest.yaml` | 78 | 0 | 148 |
| `07-niit-long-term-gain.yaml` | 89 | 0 | 206 |
| `08-salt-phase-down.yaml` | 78 | 0 | 156 |
| `09-daf-appreciated-stock.yaml` | 78 | 0 | 145 |
| `10-hsa-contributions.yaml` | 85 | 0 | 160 |
| `11-private-activity-bond-amt.yaml` | 78 | 0 | 151 |
| `12-dated-estimated-payments.yaml` | 119 | 0 | 159 |
| **Total** | **1024** | **0** | **1993** |

## Remaining mismatches

None. Every scenario exited 0.

## Harness corrections

| Scenario | Form and line | Initial engine | Initial OTS | Engine minus OTS | Cause and correction |
| --- | --- | ---: | ---: | ---: | --- |
| 09 | Schedule A line 14 (`A14`) | $0.00 | $30,000.00 | −$30,000.00 | The harness pointed OTS's total gifts line at the engine's prior-year carryover fact. OTS adds lines 11–13 in `taxsolve_US_1040_2025.c:2506`. Map `A13` to `/scheduleALine14` and `A14` to `/scheduleALine15`, the engine's total allowable gifts. [2025 Schedule A, lines 11–14](https://www.irs.gov/pub/irs-prior/f1040sa--2025.pdf) |
| 10 | Form 8889 line 16 | Blank | $0.00 | N/A | The engine leaves the taxable distribution line blank for a contributions-only return. OTS prints the result of its distribution calculation even when all inputs are zero (`taxsolve_HSA_f8889.c:134–140`). The comparison now treats the blank engine line as zero. [2025 Form 8889, Part II](https://www.irs.gov/pub/irs-prior/f8889--2025.pdf) |
| 12 | Form 2210 line 13, column (a) (`SecA_13a`) | $6,000.00 | $0.00 | +$6,000.00 | The harness compared an internal engine value for a shaded cell. OTS copies line 11 to line 15 in column (a), then prints zero placeholders for lines 12–14 (`taxsolve_f2210_2025.c:585–594,626–630`). The three cells are now unmapped. Both solvers report $6,000 on lines 11 and 15. [2025 Form 2210, Part III Section A](https://www.irs.gov/pub/irs-prior/f2210--2025.pdf) |

The expanded mappings also compare Schedule D box totals, Schedule A mortgage interest and gift lines, Form 8889 contributions and the remaining deduction limit, the Schedule 1 HSA deduction transfer, and Form 2210 line 8. OTS Schedule A line 17 maps to the engine's pre-limit itemized total. The Schedule 1 HSA mapping treats the blank deduction as zero on the eleven returns without HSA activity. The existing converter provided the inputs needed for all 12 scenarios.

## Oracle limits

In each scenario the engine supplies `Collectibles` (28% Rate Gain Worksheet inputs), `D19` (unrecaptured section 1250 gain), `AMTws2g` (private activity bond interest), `S3_1` (foreign tax credit), and Form 8960 `L9b` (state and local income taxes allocable to net investment income). The table lists the nonzero transfers. All other engine-supplied amounts in that set are zero for the scenario. For example, a reported `D19`, `S3_1`, or Form 8960 line 9b match confirms the transfer. The associated tax calculations check the consequences of those inputs. OTS reads these inputs in `taxsolve_US_1040_2025.c:1292–1294,2672,2752` and `taxsolve_f8960_2025.c:173–180`.

In all 12 scenarios, the harness feeds OTS Form 8959 line 18 and Form 8960 line 17 back to OTS Form 1040 as `S2_11` and `S2_12`. The standalone solvers calculate the surtaxes, and the 1040 pass checks how those results are applied. The same distinction applies to `L25c` (Form 8959 line 24), `L13a` (Form 8995 line 15), and `S1_13` (Form 8889 line 13 when applicable). The 1040 solver calculates AMT internally. The mapped AMT result is Schedule 2 line 2. See `taxsolve_US_1040_2025.c:2318,2698–2699,2754–2769`.

| Scenario | Nonzero engine-supplied inputs | What the OTS runs check |
| --- | --- | --- |
| 01 | None | Wages, standard deduction and $5,075 total tax. |
| 02 | None | Form 8959 computes $1,800 of Additional Medicare Tax and $1,800 of additional withholding. Form 1040 checks their transfer. |
| 03 | None | Schedule D line 1b has $1,000 of short-term gain. The harness supplies the adjusted basis amounts from the lots and treats the ESPP compensation as included in W-2 wages. |
| 04 | None | Schedule D lines 1b and 2 report a $200 wash-sale-adjusted loss and a $1,200 short-term gold ETF gain. The wash-sale disallowance is supplied in the fixture. |
| 05 | `Collectibles` $20,000 | OTS nets the supplied amount onto Schedule D line 18 and applies the Schedule D Tax Worksheet with $3,500 of qualified dividends. It derives sale gain from the lot inputs and uses the supplied collectibles subtotal for the special rate. |
| 06 | None | Form 8995 computes the $500 REIT dividend deduction. Form 1040 checks the transfer and includes $2,200 of taxable Treasury interest. |
| 07 | None | OTS computes the $50,000 gain and $1,140 of NIIT. Form 1040 checks the NIIT transfer to Schedule 2. |
| 08 | None | Schedule A lines 5e and 17 agree at $10,000 and $38,000. Form 8959 computes $3,600 of Additional Medicare Tax, which the 1040 solver receives as an input. The mortgage interest goes into Schedule A as a dollar amount. |
| 09 | None | OTS receives $45,000 in contributed stock value on Schedule A line 12 and applies a 30% AGI cap. Its $15,000 excess agrees with the engine's carryover export in a separate manual check. See below. |
| 10 | None | The harness supplies the $4,300 TY2025 self-only amount to Form 8889 line 3. OTS subtracts the $3,000 box 12 W contribution, computes a $1,300 personal deduction and passes it to Schedule 1. The contribution limit input is prepared by the harness (`taxsolve_HSA_f8889.c:110–130`). |
| 11 | `AMTws2g` $85,000 | OTS computes $11,739 of AMT from the supplied private activity bond adjustment. Tax-exempt interest on Form 1040 line 2a agrees independently from the fixture inputs. |
| 12 | None | The harness assigns dated payments to quarters, spreads withholding evenly, and supplies Form 2210 lines 8 and 11. OTS checks the $29,040.30 required annual payment and the downstream quarterly shortfalls. OTS accepts the prior-year safe harbor amount and quarterly credits as inputs (`taxsolve_f2210_2025.c:241–250,318–321`). Its manual penalty worksheet amount on line 19 is outside the comparison (`189,634–641`). |

The sales converter passes the fixture's holding period and precomputed column (g) adjustment. OTS recomputes the gain but has no independent vesting, purchase-plan, replacement-lot, or holding-period calculation for these inputs. The DAF case assumes a qualifying sponsor and excludes other gifts. OTS caps the single noncash amount and emits the excess in prose (`taxsolve_US_1040_2025.c:2435–2443`), which the automated summary does not count. A manual OTS 1040 run printed a $15,000 excess and `tsx src/cli.ts carryover fixtures/ots/09-daf-appreciated-stock.yaml` exported $15,000 in the `capitalGain30` category. California returns are outside this audit. [IRS Publication 526 (2025), limits and carryovers](https://www.irs.gov/publications/p526)

## Reproduce

From `engine/`:

```bash
export OTS_BIN_DIR="$(git rev-parse --show-toplevel)/vendor-ots/ots-2025/built"
for scenario in fixtures/ots/*.yaml; do
  npx tsx src/cli.ts ots-diff "$scenario"
done
npm test
npx tsc --noEmit
env -u OTS_BIN_DIR npm test
env -u OTS_BIN_DIR npx tsc --noEmit
```
