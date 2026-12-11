# M1 scope audit

This report evaluates a synthetic TY2024 W-2 return. The static dependency closure includes alternate formula branches. Collection member completeness is checked for items present on this return.

## Key results

- `/agi` = 400000.00 (complete)
- `/taxableIncome` = 385400.00 (complete)
- `/totalTax` = 105265.00 (complete)
- `/totalPayments` = 90000.00 (complete)
- `/balanceDue` = 15265.00 (complete)

## Knockouts and submission blocks

### Fired

- `/flowIncomplete`. [flow.xml:662](../../direct-file/backend/src/main/resources/tax/flow.xml#L662)
- `/flowIsKnockedOut`. [flow.xml:10](../../direct-file/backend/src/main/resources/tax/flow.xml#L10)
- `/knockoutFormW2s`. [imported.xml:524](../../direct-file/backend/src/main/resources/tax/imported.xml#L524)
- `/knockoutMedicareWages`. [formW2s.xml:612](../../direct-file/backend/src/main/resources/tax/formW2s.xml#L612)
- `/primaryFilerHasIncompleteFormW2s`. [formW2s.xml:373](../../direct-file/backend/src/main/resources/tax/formW2s.xml#L373)

### Unresolved (77)

- `/dependentsRequiredToFile`. [ptc.xml:544](../../direct-file/backend/src/main/resources/tax/ptc.xml#L544) · `/filers/#49d4f1b3-79fb-50d4-8767-4c17580e4968/causesHsaMfsLine6Knockout`. [hsa.xml:798](../../direct-file/backend/src/main/resources/tax/hsa.xml#L798)
- `/filers/#5899305f-1cb5-5eac-a179-02e23549c23e/causesHsaMfsLine6Knockout`. [hsa.xml:798](../../direct-file/backend/src/main/resources/tax/hsa.xml#L798) · `/filers/#49d4f1b3-79fb-50d4-8767-4c17580e4968/hsaDistributionNotNormalKnockout`. [hsa.xml:1171](../../direct-file/backend/src/main/resources/tax/hsa.xml#L1171)
- `/filers/#5899305f-1cb5-5eac-a179-02e23549c23e/hsaDistributionNotNormalKnockout`. [hsa.xml:1171](../../direct-file/backend/src/main/resources/tax/hsa.xml#L1171) · `/flowKnockoutBox15`. [form1099Rs.xml:2567](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml#L2567)
- `/flowKnockoutEarningsOnExcessContributions`. [hsa.xml:1045](../../direct-file/backend/src/main/resources/tax/hsa.xml#L1045) · `/flowKnockoutForDeathBenefitPaymentDate`. [form1099Rs.xml:3360](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml#L3360)
- `/flowKnockoutForPreTaxToPostTaxRollover`. [form1099Rs.xml:639](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml#L639) · `/flowKnockoutForRollover`. [form1099Rs.xml:562](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml#L562)
- `/flowKnockoutHasApplicableRegisteredDomesticPartnership`. [filers.xml:4368](../../direct-file/backend/src/main/resources/tax/filers.xml#L4368) · `/flowKnockoutHasRRTACodesInBox14NotInNY`. [formW2s.xml:551](../../direct-file/backend/src/main/resources/tax/formW2s.xml#L551)
- `/flowKnockoutHouseholdEmployee`. [cdcc.xml:284](../../direct-file/backend/src/main/resources/tax/cdcc.xml#L284) · `/flowKnockoutHsaDistributionCode`. [hsa.xml:1209](../../direct-file/backend/src/main/resources/tax/hsa.xml#L1209)
- `/flowKnockoutHsaDistributionFMV`. [hsa.xml:2331](../../direct-file/backend/src/main/resources/tax/hsa.xml#L2331) · `/flowKnockoutHsaDistributionsNotNormal`. [hsa.xml:1193](../../direct-file/backend/src/main/resources/tax/hsa.xml#L1193)
- `/flowKnockoutHsaExcessContributions`. [hsa.xml:355](../../direct-file/backend/src/main/resources/tax/hsa.xml#L355) · `/flowKnockoutHsaMedicalSavingsAccountType`. [hsa.xml:368](../../direct-file/backend/src/main/resources/tax/hsa.xml#L368)
- `/flowKnockoutHsaUnqualifiedDistributions`. [hsa.xml:2293](../../direct-file/backend/src/main/resources/tax/hsa.xml#L2293) · `/flowKnockoutMadeQualifiedHsaFundingDistribution`. [hsa.xml:3419](../../direct-file/backend/src/main/resources/tax/hsa.xml#L3419)
- `/flowKnockoutMFSLine6Check`. [hsa.xml:805](../../direct-file/backend/src/main/resources/tax/hsa.xml#L805) · `/flowKnockoutRetirementAmountAllocableToIRR`. [form1099Rs.xml:2256](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml#L2256)
- `/flowKnockoutRetirementCapitalGain`. [form1099Rs.xml:1074](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml#L1074) · `/flowKnockoutRetirementFactaFilingRequirement`. [form1099Rs.xml:2680](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml#L2680)
- `/flowKnockoutRetirementNetUnrealizedAppreciation`. [form1099Rs.xml:3073](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml#L3073) · `/flowKnockoutRetirementPublicSafetyOfficer`. [form1099Rs.xml:2815](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml#L2815)
- `/flowKnockoutRetirementQualifiedDisasterDistribution`. [form1099Rs.xml:3237](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml#L3237) · `/flowKnockoutRetirementQualifiedEarlyDistribution`. [form1099Rs.xml:3314](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml#L3314)
- `/flowKnockoutRetirementTaxableAmountNotDetermined`. [form1099Rs.xml:958](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml#L958) · `/flowKnockoutRetirementTaxableAmountNotDeterminedNotCheckedTaxableAmountBlank`. [form1099Rs.xml:1016](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml#L1016)
- `/flowKnockoutRetirementTotalDistribution`. [form1099Rs.xml:1216](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml#L1216) · `/flowKnockoutStatutoryEmployee`. [formW2s.xml:477](../../direct-file/backend/src/main/resources/tax/formW2s.xml#L477)
- `/flowKnockoutThirdPartySickPay`. [formW2s.xml:496](../../direct-file/backend/src/main/resources/tax/formW2s.xml#L496) · `/flowKnockoutUnsupportedState`. [filers.xml:4474](../../direct-file/backend/src/main/resources/tax/filers.xml#L4474)
- `/form1099Miscs/secondaryFilerUsedWithoutMFJ`. [form1099Misc.xml:293](../../direct-file/backend/src/main/resources/tax/form1099Misc.xml#L293) · `/form1099Rs/*/causesBox15Knockout`. [form1099Rs.xml:2530](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml#L2530)
- `/form1099Rs/*/causesDeathBenefitPaymentKO`. [form1099Rs.xml:3348](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml#L3348) · `/form1099Rs/*/causesPreTaxToPostTaxRolloverKO`. [form1099Rs.xml:615](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml#L615)
- `/form1099Rs/*/causesPSOPremiumsKnockout`. [form1099Rs.xml:2786](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml#L2786) · `/form1099Rs/*/causesQualifiedEarlyDistributionKO`. [form1099Rs.xml:3283](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml#L3283)
- `/form1099Rs/*/causesRetirementAmountAllocableToIRRKO`. [form1099Rs.xml:2217](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml#L2217) · `/form1099Rs/*/causesRetirementBox8PercentageKO`. [form1099Rs.xml:2003](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml#L2003)
- `/form1099Rs/*/causesRetirementBox8ValueKO`. [form1099Rs.xml:1926](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml#L1926) · `/form1099Rs/*/causesRetirementBox9aPercentageKO`. [form1099Rs.xml:2092](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml#L2092)
- `/form1099Rs/*/causesRetirementCapitalGainKO`. [form1099Rs.xml:1094](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml#L1094) · `/form1099Rs/*/causesRetirementNetUnrealizedAppreciation`. [form1099Rs.xml:3093](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml#L3093)
- `/form1099Rs/*/causesRetirementTaxableAmountNotDeterminedNotCheckedTaxableAmountBlankKO`. [form1099Rs.xml:978](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml#L978) · `/form1099Rs/*/causesRetirementTotalDistributionKO`. [form1099Rs.xml:1187](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml#L1187)
- `/form1099Rs/*/causesRolloverKO`. [form1099Rs.xml:531](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml#L531) · `/form1099Rs/secondaryFilerUsedWithoutMFJ`. [form1099Rs.xml:109](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml#L109)
- `/hasEmployerSponsoredPlan`. [ptc.xml:1818](../../direct-file/backend/src/main/resources/tax/ptc.xml#L1818) · `/hasHsaDistributionsWithoutActivity`. [hsa.xml:1436](../../direct-file/backend/src/main/resources/tax/hsa.xml#L1436)
- `/hasImmigrationStatusNotEligibleForMarketplace`. [ptc.xml:711](../../direct-file/backend/src/main/resources/tax/ptc.xml#L711) · `/hasMoreTaxThanDistributionsOn1099Rs`. [form1099Rs.xml:2385](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml#L2385)
- `/hsaDistributions/*/causesEarningsOnExcessContributionsKO`. [hsa.xml:1006](../../direct-file/backend/src/main/resources/tax/hsa.xml#L1006) · `/hsaDistributions/*/causesFmvKnockout`. [hsa.xml:2311](../../direct-file/backend/src/main/resources/tax/hsa.xml#L2311)
- `/hsaDistributions/*/causesUnqualifiedDistributionsKnockout`. [hsa.xml:2256](../../direct-file/backend/src/main/resources/tax/hsa.xml#L2256) · `/hsaDistributions/secondaryFilerUsedWithoutMFJ`. [hsa.xml:1455](../../direct-file/backend/src/main/resources/tax/hsa.xml#L1455)
- `/incomeSourcesSupported` (fires when false). [income.xml:5](../../direct-file/backend/src/main/resources/tax/income.xml#L5) · `/knockoutCdccWorksheetA`. [cdcc.xml:2555](../../direct-file/backend/src/main/resources/tax/cdcc.xml#L2555)
- `/knockoutDisabilityAndAnotherCode`. [form1099Rs.xml:1484](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml#L1484) · `/knockoutForForm1099RBox8Percentage`. [form1099Rs.xml:2053](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml#L2053)
- `/knockoutForForm1099RBox8Value`. [form1099Rs.xml:1964](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml#L1964) · `/knockoutForForm1099RBox9aPercentage`. [form1099Rs.xml:2140](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml#L2140)
- `/knockoutIndirectRollover`. [form1099Rs.xml:1520](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml#L1520) · `/knockoutIraSepSimple`. [form1099Rs.xml:1464](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml#L1464)
- `/knockoutSubjectToCommunityPropertyLaws`. [filers.xml:4381](../../direct-file/backend/src/main/resources/tax/filers.xml#L4381) · `/knockoutTaxableAmountNotDetermined`. [form1099Rs.xml:1538](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml#L1538)
- `/knockoutTaxablePensionRollover`. [form1099Rs.xml:1502](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml#L1502) · `/madeIraContributions`. [income.xml:163](../../direct-file/backend/src/main/resources/tax/income.xml#L163)
- `/notDigitalAssets` (fires when false). [income.xml:35](../../direct-file/backend/src/main/resources/tax/income.xml#L35) · `/primaryFilerResidencyKnockout`. [filers.xml:1869](../../direct-file/backend/src/main/resources/tax/filers.xml#L1869)
- `/selfReportedHasMultiple1095As`. [ptc.xml:578](../../direct-file/backend/src/main/resources/tax/ptc.xml#L578) · `/spouseItemizesKnockout`. [filers.xml:3355](../../direct-file/backend/src/main/resources/tax/filers.xml#L3355)
- `/tpNeedsToAdd1095A`. [ptc.xml:1027](../../direct-file/backend/src/main/resources/tax/ptc.xml#L1027) · `/tpNeedsToDelete1095A`. [ptc.xml:1042](../../direct-file/backend/src/main/resources/tax/ptc.xml#L1042)
- `/wantsToUseAltCalculations`. [ptc.xml:9727](../../direct-file/backend/src/main/resources/tax/ptc.xml#L9727)

### Clear (101)

## Secondary filer references in the total-tax closure

- `/maybeEligibleForCdccBase`. [cdcc.xml:123](../../direct-file/backend/src/main/resources/tax/cdcc.xml#L123) · `/cdccSecondaryFilerBaseWagesAreLessThanMaxExclusion`. [cdcc.xml:612](../../direct-file/backend/src/main/resources/tax/cdcc.xml#L612)
- `/cdccSecondaryFilerDependentCareBenefitsAmount`. [cdcc.xml:2641](../../direct-file/backend/src/main/resources/tax/cdcc.xml#L2641) · `/hasReportedSecondaryFilerDependentCareBenefits`. [cdcc.xml:2974](../../direct-file/backend/src/main/resources/tax/cdcc.xml#L2974)
- `/tpCanBeAskedAboutNonTaxablePayments`. [elderlyAndDisabled.xml:687](../../direct-file/backend/src/main/resources/tax/elderlyAndDisabled.xml#L687) · `/edcLine3`. [elderlyAndDisabled.xml:771](../../direct-file/backend/src/main/resources/tax/elderlyAndDisabled.xml#L771)
- `/edcLine4`. [elderlyAndDisabled.xml:785](../../direct-file/backend/src/main/resources/tax/elderlyAndDisabled.xml#L785) · `/edcLine5`. [elderlyAndDisabled.xml:811](../../direct-file/backend/src/main/resources/tax/elderlyAndDisabled.xml#L811)
- `/edcLine6`. [elderlyAndDisabled.xml:837](../../direct-file/backend/src/main/resources/tax/elderlyAndDisabled.xml#L837) · `/edcLine7`. [elderlyAndDisabled.xml:864](../../direct-file/backend/src/main/resources/tax/elderlyAndDisabled.xml#L864)
- `/statusBasedDisabilityIncome`. [elderlyAndDisabled.xml:973](../../direct-file/backend/src/main/resources/tax/elderlyAndDisabled.xml#L973) · `/filers/*/maybeEligibleForDisabilityCredit`. [elderlyAndDisabled.xml:1750](../../direct-file/backend/src/main/resources/tax/elderlyAndDisabled.xml#L1750)
- `/atLeastOneTpIs65OrOlder`. [filers.xml:692](../../direct-file/backend/src/main/resources/tax/filers.xml#L692) · `/atLeastOneTpIsUnder65`. [filers.xml:720](../../direct-file/backend/src/main/resources/tax/filers.xml#L720)
- `/secondaryFilerIsClaimedAsDependent`. [filers.xml:1195](../../direct-file/backend/src/main/resources/tax/filers.xml#L1195) · `/eitherFilerIsClaimedAsDependent`. [filers.xml:1215](../../direct-file/backend/src/main/resources/tax/filers.xml#L1215)
- `/flowMFJSpouseFilingRequirementSubsection`. [filers.xml:1421](../../direct-file/backend/src/main/resources/tax/filers.xml#L1421) · `/secondaryFiler`. [filers.xml:3166](../../direct-file/backend/src/main/resources/tax/filers.xml#L3166)
- `/secondarySomeoneCanClaimForTaxBenefits`. [filers.xml:3209](../../direct-file/backend/src/main/resources/tax/filers.xml#L3209) · `/minimumFilerDateOfBirth`. [filers.xml:3306](../../direct-file/backend/src/main/resources/tax/filers.xml#L3306)
- `/secondaryFilerDateOfDeath`. [filers.xml:3386](../../direct-file/backend/src/main/resources/tax/filers.xml#L3386) · `/secondaryFilerAgeDuringDeathYear`. [filers.xml:3442](../../direct-file/backend/src/main/resources/tax/filers.xml#L3442)
- `/secondaryFilerAgeDayBeforeDeath`. [filers.xml:3457](../../direct-file/backend/src/main/resources/tax/filers.xml#L3457) · `/MFJDeceasedSpouseReachedAge65ForStandardD`. [filers.xml:3659](../../direct-file/backend/src/main/resources/tax/filers.xml#L3659)
- `/MFSSpouseProvidesNoBenefits`. [filers.xml:3837](../../direct-file/backend/src/main/resources/tax/filers.xml#L3837) · `/secondaryFilerResidencyEligibleForMFJ`. [filers.xml:3881](../../direct-file/backend/src/main/resources/tax/filers.xml#L3881)
- `/eitherFilerUSCitizenOrNational`. [filers.xml:4997](../../direct-file/backend/src/main/resources/tax/filers.xml#L4997) · `/secondaryFilerIsCitizenOrNational`. [filers.xml:5068](../../direct-file/backend/src/main/resources/tax/filers.xml#L5068)
- `/filers/*/isEligibleForSaversCredit`. [filers.xml:5311](../../direct-file/backend/src/main/resources/tax/filers.xml#L5311) · `/eligibleForMFJ`. [filingStatus.xml:512](../../direct-file/backend/src/main/resources/tax/filingStatus.xml#L512)
- `/form1099Rs/*/belongsToSecondaryFiler`. [form1099Rs.xml:83](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml#L83) · `/secondaryFiler1099Rs`. [form1099Rs.xml:833](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml#L833)
- `/secondaryFiler1099RsReportedOnSaversCredit`. [form1099Rs.xml:910](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml#L910) · `/formW2s/*/belongsToSecondaryFiler`. [formW2s.xml:6254](../../direct-file/backend/src/main/resources/tax/formW2s.xml#L6254)
- `/secondaryFilerWages`. [formW2s.xml:6466](../../direct-file/backend/src/main/resources/tax/formW2s.xml#L6466) · `/secondaryFilerHasW2WagesGreaterThan0`. [formW2s.xml:6477](../../direct-file/backend/src/main/resources/tax/formW2s.xml#L6477)
- `/secondaryFilerTotalHsaContributionsFromW2s`. [formW2s.xml:6493](../../direct-file/backend/src/main/resources/tax/formW2s.xml#L6493) · `/hasSecondaryFilerHsaContributionsFromW2s`. [formW2s.xml:6503](../../direct-file/backend/src/main/resources/tax/formW2s.xml#L6503)
- `/secondaryFilerW2s`. [formW2s.xml:6609](../../direct-file/backend/src/main/resources/tax/formW2s.xml#L6609) · `/MFJSpouseCombatPay`. [formW2s.xml:6706](../../direct-file/backend/src/main/resources/tax/formW2s.xml#L6706)
- `/flowSecondaryFilerHasNoHsaContributionsOnW2andMFJ`. [hsa.xml:67](../../direct-file/backend/src/main/resources/tax/hsa.xml#L67) · `/filers/*/mayHaveHsaContributionsNotConsideringKos`. [hsa.xml:589](../../direct-file/backend/src/main/resources/tax/hsa.xml#L589)
- `/secondaryFilerHadNonW2HsaActivity`. [hsa.xml:860](../../direct-file/backend/src/main/resources/tax/hsa.xml#L860) · `/someFilerHasSomeHsaActivityNotConsideringKos`. [hsa.xml:876](../../direct-file/backend/src/main/resources/tax/hsa.xml#L876)
- `/filers/*/hsaContributionsW2sTotal`. [hsa.xml:1605](../../direct-file/backend/src/main/resources/tax/hsa.xml#L1605) · `/hsaTotalDeductibleAmount`. [hsa.xml:1820](../../direct-file/backend/src/main/resources/tax/hsa.xml#L1820)
- `/hsaSecondaryFilerAllocatedContributionLimit`. [hsa.xml:2738](../../direct-file/backend/src/main/resources/tax/hsa.xml#L2738) · `/hsaMarriedFilersHaveFamilyCoverage`. [hsa.xml:2851](../../direct-file/backend/src/main/resources/tax/hsa.xml#L2851)
- `/secondaryFilerUnreportedHouseholdWages`. [income.xml:206](../../direct-file/backend/src/main/resources/tax/income.xml#L206) · `/secondaryFilerUnreportedTipIncome`. [income.xml:246](../../direct-file/backend/src/main/resources/tax/income.xml#L246)
- `/secondaryFilerMedicareWaiverPayments`. [income.xml:286](../../direct-file/backend/src/main/resources/tax/income.xml#L286) · `/secondaryFilerEmployerProvidedAdoptionBenefits`. [income.xml:335](../../direct-file/backend/src/main/resources/tax/income.xml#L335)
- `/secondaryFilerWagesFrom8919`. [income.xml:367](../../direct-file/backend/src/main/resources/tax/income.xml#L367) · `/secondaryFilerOtherEarnedIncome`. [income.xml:402](../../direct-file/backend/src/main/resources/tax/income.xml#L402)
- `/secondaryFilerEmployerIncomeSubtotalBase`. [income.xml:447](../../direct-file/backend/src/main/resources/tax/income.xml#L447) · `/employerIncomeSubtotal`. [income.xml:467](../../direct-file/backend/src/main/resources/tax/income.xml#L467)
- `/cdccSecondaryEarnedIncomeWithCombatPayForCredits`. [income.xml:1176](../../direct-file/backend/src/main/resources/tax/income.xml#L1176) · `/cdccEarnedIncomeSecondaryFilerPartIII`. [income.xml:1576](../../direct-file/backend/src/main/resources/tax/income.xml#L1576)
- `/filerNotQualifiedForPtcBecauseOfStatusAndResidenceInfo`. [ptc.xml:763](../../direct-file/backend/src/main/resources/tax/ptc.xml#L763) · `/eligibleForSaversCredit`. [saversCredits.xml:212](../../direct-file/backend/src/main/resources/tax/saversCredits.xml#L212)
- `/secondaryFilerIsEligibleForSaversCredit`. [saversCredits.xml:491](../../direct-file/backend/src/main/resources/tax/saversCredits.xml#L491) · `/secondaryFilerIraAndAbleContributions`. [saversCredits.xml:542](../../direct-file/backend/src/main/resources/tax/saversCredits.xml#L542)
- `/unfilteredSecondaryFilersDeferralsAndContributions`. [saversCredits.xml:604](../../direct-file/backend/src/main/resources/tax/saversCredits.xml#L604) · `/secondaryFilersDeferralsAndContributions`. [saversCredits.xml:615](../../direct-file/backend/src/main/resources/tax/saversCredits.xml#L615)
- `/secondaryFilerTotalContributions`. [saversCredits.xml:672](../../direct-file/backend/src/main/resources/tax/saversCredits.xml#L672) · `/secondaryFilerTotalContributionsLessDistributions`. [saversCredits.xml:727](../../direct-file/backend/src/main/resources/tax/saversCredits.xml#L727)
- `/primaryFilerGrossDistributions`. [saversCredits.xml:810](../../direct-file/backend/src/main/resources/tax/saversCredits.xml#L810) · `/secondaryFilerSaversEligibleGrossDistributions`. [saversCredits.xml:848](../../direct-file/backend/src/main/resources/tax/saversCredits.xml#L848)
- `/secondaryFilerGrossDistributions`. [saversCredits.xml:888](../../direct-file/backend/src/main/resources/tax/saversCredits.xml#L888) · `/secondaryFilerMaxCreditCalc`. [saversCredits.xml:975](../../direct-file/backend/src/main/resources/tax/saversCredits.xml#L975)
- `/combinedCreditLimit`. [saversCredits.xml:1011](../../direct-file/backend/src/main/resources/tax/saversCredits.xml#L1011) · `/additionalStandardDeductionItems`. [standardDeduction.xml:6](../../direct-file/backend/src/main/resources/tax/standardDeduction.xml#L6)
- `/secondaryFilerAdditionalStandardDeductionItems`. [standardDeduction.xml:51](../../direct-file/backend/src/main/resources/tax/standardDeduction.xml#L51) · `/secondaryFilerIs65OrOlderForDeduction`. [standardDeduction.xml:84](../../direct-file/backend/src/main/resources/tax/standardDeduction.xml#L84)

## Stubs

Single-literal formulas in the total-tax dependency closure, including fixed tax parameters.

- `/cdccCareExpensesFallOffThreshold` = `15000`. [cdcc.xml:2319](../../direct-file/backend/src/main/resources/tax/cdcc.xml#L2319) · `/cdccCareExpensesPlateauThreshold` = `43000`. [cdcc.xml:2328](../../direct-file/backend/src/main/resources/tax/cdcc.xml#L2328)
- `/cdccCreditForPriorYearExpenses` = `0`. [cdcc.xml:2506](../../direct-file/backend/src/main/resources/tax/cdcc.xml#L2506) · `/cdccMaximumExclusionForMFS` = `2500`. [cdcc.xml:3162](../../direct-file/backend/src/main/resources/tax/cdcc.xml#L3162)
- `/cdccMaximumExclusionForNonMFS` = `5000`. [cdcc.xml:3170](../../direct-file/backend/src/main/resources/tax/cdcc.xml#L3170) · `/cdccSomeOfExclusionIsFromSoleProprietorShipOrPartnership` = `false`. [cdcc.xml:3403](../../direct-file/backend/src/main/resources/tax/cdcc.xml#L3403)
- `/cdccMaxClaimableExpenseWithOneQP` = `3000`. [cdcc.xml:3701](../../direct-file/backend/src/main/resources/tax/cdcc.xml#L3701) · `/cdccMaxClaimableExpenseWithTwoQP` = `6000`. [cdcc.xml:3708](../../direct-file/backend/src/main/resources/tax/cdcc.xml#L3708)
- `/form1099RsDistributionCodeValidChars` = `247BGH`. [constants.xml:860](../../direct-file/backend/src/main/resources/tax/constants.xml#L860) · `/maxCtcAmount` = `2000`. [ctcOdc.xml:192](../../direct-file/backend/src/main/resources/tax/ctcOdc.xml#L192)
- `/maxOdcAmount` = `500`. [ctcOdc.xml:287](../../direct-file/backend/src/main/resources/tax/ctcOdc.xml#L287) · `/maxIndividualEducatorExpensesLimit` = `300`. [educatorAdjustment.xml:103](../../direct-file/backend/src/main/resources/tax/educatorAdjustment.xml#L103)
- `/edcMaxSingleHohQssAgiLimit` = `17500`. [elderlyAndDisabled.xml:88](../../direct-file/backend/src/main/resources/tax/elderlyAndDisabled.xml#L88) · `/edcMaxMfsAgiLimit` = `12500`. [elderlyAndDisabled.xml:96](../../direct-file/backend/src/main/resources/tax/elderlyAndDisabled.xml#L96)
- `/edcMaxMfjBothAgiLimit` = `25000`. [elderlyAndDisabled.xml:103](../../direct-file/backend/src/main/resources/tax/elderlyAndDisabled.xml#L103) · `/edcMaxMfjOnlyOneAgiLimit` = `20000`. [elderlyAndDisabled.xml:110](../../direct-file/backend/src/main/resources/tax/elderlyAndDisabled.xml#L110)
- `/edcMaxSingleHohQssNontaxableLimit` = `5000`. [elderlyAndDisabled.xml:519](../../direct-file/backend/src/main/resources/tax/elderlyAndDisabled.xml#L519) · `/edcMaxMfsNontaxableLimit` = `3750`. [elderlyAndDisabled.xml:528](../../direct-file/backend/src/main/resources/tax/elderlyAndDisabled.xml#L528)
- `/edcMaxMfjBothNontaxableLimit` = `7500`. [elderlyAndDisabled.xml:537](../../direct-file/backend/src/main/resources/tax/elderlyAndDisabled.xml#L537) · `/edcMaxMfjOnlyOneNontaxableLimit` = `5000`. [elderlyAndDisabled.xml:546](../../direct-file/backend/src/main/resources/tax/elderlyAndDisabled.xml#L546)
- `/form1099Miscs/*/isAlaskaPfd` = `true`. [form1099Misc.xml:119](../../direct-file/backend/src/main/resources/tax/form1099Misc.xml#L119) · `/filers/*/hsaFundingDistributionsTotal` = `0`. [hsa.xml:619](../../direct-file/backend/src/main/resources/tax/hsa.xml#L619)
- `/filers/*/hadCoverageDisqualifyingHsaContributions` = `false`. [hsa.xml:1124](../../direct-file/backend/src/main/resources/tax/hsa.xml#L1124) · `/primaryFilerUnreportedHouseholdWages` = `0`. [income.xml:194](../../direct-file/backend/src/main/resources/tax/income.xml#L194)
- `/secondaryFilerUnreportedHouseholdWages` = `0`. [income.xml:206](../../direct-file/backend/src/main/resources/tax/income.xml#L206) · `/primaryFilerUnreportedTipIncome` = `0`. [income.xml:234](../../direct-file/backend/src/main/resources/tax/income.xml#L234)
- `/secondaryFilerUnreportedTipIncome` = `0`. [income.xml:246](../../direct-file/backend/src/main/resources/tax/income.xml#L246) · `/primaryFilerMedicareWaiverPayments` = `0`. [income.xml:274](../../direct-file/backend/src/main/resources/tax/income.xml#L274)
- `/secondaryFilerMedicareWaiverPayments` = `0`. [income.xml:286](../../direct-file/backend/src/main/resources/tax/income.xml#L286) · `/primaryFilerEmployerProvidedAdoptionBenefits` = `0`. [income.xml:325](../../direct-file/backend/src/main/resources/tax/income.xml#L325)
- `/secondaryFilerEmployerProvidedAdoptionBenefits` = `0`. [income.xml:335](../../direct-file/backend/src/main/resources/tax/income.xml#L335) · `/primaryFilerWagesFrom8919` = `0`. [income.xml:357](../../direct-file/backend/src/main/resources/tax/income.xml#L357)
- `/secondaryFilerWagesFrom8919` = `0`. [income.xml:367](../../direct-file/backend/src/main/resources/tax/income.xml#L367) · `/ordinaryDividends` = `0`. [income.xml:497](../../direct-file/backend/src/main/resources/tax/income.xml#L497)
- `/taxableIraDistributions` = `0`. [income.xml:517](../../direct-file/backend/src/main/resources/tax/income.xml#L517) · `/capitalGainsOrLosses` = `0`. [income.xml:697](../../direct-file/backend/src/main/resources/tax/income.xml#L697)
- `/maximumTaxableInterestIncomeBeforeScheduleB` = `1500`. [interest.xml:202](../../direct-file/backend/src/main/resources/tax/interest.xml#L202) · `/ptcRepaymentLimitationLessThan200PercentFplSingle` = `375`. [ptc.xml:9359](../../direct-file/backend/src/main/resources/tax/ptc.xml#L9359)
- `/ptcRepaymentLimitationLessThan200PercentFplOther` = `750`. [ptc.xml:9368](../../direct-file/backend/src/main/resources/tax/ptc.xml#L9368) · `/ptcRepaymentLimitationLessThan300PercentFplSingle` = `950`. [ptc.xml:9377](../../direct-file/backend/src/main/resources/tax/ptc.xml#L9377)
- `/ptcRepaymentLimitationLessThan300PercentFplOther` = `1900`. [ptc.xml:9386](../../direct-file/backend/src/main/resources/tax/ptc.xml#L9386) · `/ptcRepaymentLimitationLessThan400PercentFplSingle` = `1575`. [ptc.xml:9395](../../direct-file/backend/src/main/resources/tax/ptc.xml#L9395)
- `/ptcRepaymentLimitationLessThan400PercentFplOther` = `3150`. [ptc.xml:9404](../../direct-file/backend/src/main/resources/tax/ptc.xml#L9404) · `/maxIncomeLimitForMFJ` = `76500`. [saversCredits.xml:4](../../direct-file/backend/src/main/resources/tax/saversCredits.xml#L4)
- `/maxIncomeLimitForHOH` = `57375`. [saversCredits.xml:15](../../direct-file/backend/src/main/resources/tax/saversCredits.xml#L15) · `/maxIncomeLimitForOther` = `38250`. [saversCredits.xml:26](../../direct-file/backend/src/main/resources/tax/saversCredits.xml#L26)
- `/unfilteredPrimaryFilerIraAndAbleContributions` = `0`. [saversCredits.xml:501](../../direct-file/backend/src/main/resources/tax/saversCredits.xml#L501) · `/unfilteredSecondaryFilerIraAndAbleContributions` = `0`. [saversCredits.xml:534](../../direct-file/backend/src/main/resources/tax/saversCredits.xml#L534)
- `/saversMaxCreditLimit` = `2000`. [saversCredits.xml:932](../../direct-file/backend/src/main/resources/tax/saversCredits.xml#L932) · `/sched3Line1` = `0`. [schedule3.xml:47](../../direct-file/backend/src/main/resources/tax/schedule3.xml#L47)
- `/sched3Line3` = `0`. [schedule3.xml:55](../../direct-file/backend/src/main/resources/tax/schedule3.xml#L55) · `/sched3Line5b` = `0`. [schedule3.xml:63](../../direct-file/backend/src/main/resources/tax/schedule3.xml#L63)
- `/sched3Line6f` = `0`. [schedule3.xml:71](../../direct-file/backend/src/main/resources/tax/schedule3.xml#L71) · `/sched3Line6l` = `0`. [schedule3.xml:79](../../direct-file/backend/src/main/resources/tax/schedule3.xml#L79)
- `/sched3Line6m` = `0`. [schedule3.xml:87](../../direct-file/backend/src/main/resources/tax/schedule3.xml#L87) · `/socialSecurityReports/*/formType` = `SSA-1099`. [socialSecurity.xml:380](../../direct-file/backend/src/main/resources/tax/socialSecurity.xml#L380)
- `/maxIncomeForNonMFJStudentLoanInterestDeduction` = `95000`. [studentLoanAdjustment.xml:125](../../direct-file/backend/src/main/resources/tax/studentLoanAdjustment.xml#L125) · `/maxIncomeForMFJStudentLoanInterestDeduction` = `195000`. [studentLoanAdjustment.xml:135](../../direct-file/backend/src/main/resources/tax/studentLoanAdjustment.xml#L135)
- `/maxStudentLoadDeduction` = `2500`. [studentLoanAdjustment.xml:186](../../direct-file/backend/src/main/resources/tax/studentLoanAdjustment.xml#L186) · `/studentLoanPhaseOutStart` = `80000`. [studentLoanAdjustment.xml:258](../../direct-file/backend/src/main/resources/tax/studentLoanAdjustment.xml#L258)
- `/studentLoanPhaseOutStartMfj` = `165000`. [studentLoanAdjustment.xml:271](../../direct-file/backend/src/main/resources/tax/studentLoanAdjustment.xml#L271) · `/studentLoanPhaseOutComplete` = `95000`. [studentLoanAdjustment.xml:284](../../direct-file/backend/src/main/resources/tax/studentLoanAdjustment.xml#L284)
- `/studentLoanPhaseOutCompleteMfj` = `195000`. [studentLoanAdjustment.xml:297](../../direct-file/backend/src/main/resources/tax/studentLoanAdjustment.xml#L297) · `/wantsStandardDeduction` = `true`. [taxCalculations.xml:192](../../direct-file/backend/src/main/resources/tax/taxCalculations.xml#L192)
- `/taxYear` = `2024`. [yearConstants.xml:41](../../direct-file/backend/src/main/resources/tax/yearConstants.xml#L41) · `/hsaSelfOnlyCoverageLimit` = `4150`. [yearConstants.xml:77](../../direct-file/backend/src/main/resources/tax/yearConstants.xml#L77)
- `/hsaFamilyCoverageLimit` = `8300`. [yearConstants.xml:88](../../direct-file/backend/src/main/resources/tax/yearConstants.xml#L88) · `/hsaOver55AdditionalCoverageLimit` = `1000`. [yearConstants.xml:99](../../direct-file/backend/src/main/resources/tax/yearConstants.xml#L99)
- `/ordinaryRateMfjBracket1Ceiling` = `23200`. [yearConstants.xml:202](../../direct-file/backend/src/main/resources/tax/yearConstants.xml#L202) · `/ordinaryRateMfjBracket2Ceiling` = `94300`. [yearConstants.xml:213](../../direct-file/backend/src/main/resources/tax/yearConstants.xml#L213)
- `/ordinaryRateMfjBracket2BaseTax` = `2320`. [yearConstants.xml:224](../../direct-file/backend/src/main/resources/tax/yearConstants.xml#L224) · `/ordinaryRateMfjBracket3Ceiling` = `201050`. [yearConstants.xml:235](../../direct-file/backend/src/main/resources/tax/yearConstants.xml#L235)
- `/ordinaryRateMfjBracket3BaseTax` = `10852`. [yearConstants.xml:246](../../direct-file/backend/src/main/resources/tax/yearConstants.xml#L246) · `/ordinaryRateMfjBracket4Ceiling` = `383900`. [yearConstants.xml:257](../../direct-file/backend/src/main/resources/tax/yearConstants.xml#L257)
- `/ordinaryRateMfjBracket4BaseTax` = `34337`. [yearConstants.xml:268](../../direct-file/backend/src/main/resources/tax/yearConstants.xml#L268) · `/ordinaryRateMfjBracket5Ceiling` = `487450`. [yearConstants.xml:279](../../direct-file/backend/src/main/resources/tax/yearConstants.xml#L279)
- `/ordinaryRateMfjBracket5BaseTax` = `78221`. [yearConstants.xml:290](../../direct-file/backend/src/main/resources/tax/yearConstants.xml#L290) · `/ordinaryRateMfjBracket6Ceiling` = `731200`. [yearConstants.xml:301](../../direct-file/backend/src/main/resources/tax/yearConstants.xml#L301)
- `/ordinaryRateMfjBracket6BaseTax` = `111357`. [yearConstants.xml:312](../../direct-file/backend/src/main/resources/tax/yearConstants.xml#L312) · `/ordinaryRateMfjBracket7BaseTax` = `196669.50`. [yearConstants.xml:323](../../direct-file/backend/src/main/resources/tax/yearConstants.xml#L323)
- `/ordinaryRateHohBracket1Ceiling` = `16550`. [yearConstants.xml:334](../../direct-file/backend/src/main/resources/tax/yearConstants.xml#L334) · `/ordinaryRateHohBracket2Ceiling` = `63100`. [yearConstants.xml:345](../../direct-file/backend/src/main/resources/tax/yearConstants.xml#L345)
- `/ordinaryRateHohBracket2BaseTax` = `1655`. [yearConstants.xml:356](../../direct-file/backend/src/main/resources/tax/yearConstants.xml#L356) · `/ordinaryRateHohBracket3Ceiling` = `100500`. [yearConstants.xml:367](../../direct-file/backend/src/main/resources/tax/yearConstants.xml#L367)
- `/ordinaryRateHohBracket3BaseTax` = `7241`. [yearConstants.xml:378](../../direct-file/backend/src/main/resources/tax/yearConstants.xml#L378) · `/ordinaryRateHohBracket4Ceiling` = `191950`. [yearConstants.xml:389](../../direct-file/backend/src/main/resources/tax/yearConstants.xml#L389)
- `/ordinaryRateHohBracket4BaseTax` = `15469`. [yearConstants.xml:400](../../direct-file/backend/src/main/resources/tax/yearConstants.xml#L400) · `/ordinaryRateHohBracket5Ceiling` = `243700`. [yearConstants.xml:411](../../direct-file/backend/src/main/resources/tax/yearConstants.xml#L411)
- `/ordinaryRateHohBracket5BaseTax` = `37417`. [yearConstants.xml:422](../../direct-file/backend/src/main/resources/tax/yearConstants.xml#L422) · `/ordinaryRateHohBracket6Ceiling` = `609350`. [yearConstants.xml:433](../../direct-file/backend/src/main/resources/tax/yearConstants.xml#L433)
- `/ordinaryRateHohBracket6BaseTax` = `53977`. [yearConstants.xml:444](../../direct-file/backend/src/main/resources/tax/yearConstants.xml#L444) · `/ordinaryRateHohBracket7BaseTax` = `181954.50`. [yearConstants.xml:455](../../direct-file/backend/src/main/resources/tax/yearConstants.xml#L455)
- `/ordinaryRateSingleBracket1Ceiling` = `11600`. [yearConstants.xml:466](../../direct-file/backend/src/main/resources/tax/yearConstants.xml#L466) · `/ordinaryRateSingleBracket2Ceiling` = `47150`. [yearConstants.xml:477](../../direct-file/backend/src/main/resources/tax/yearConstants.xml#L477)
- `/ordinaryRateSingleBracket2BaseTax` = `1160`. [yearConstants.xml:488](../../direct-file/backend/src/main/resources/tax/yearConstants.xml#L488) · `/ordinaryRateSingleBracket3Ceiling` = `100525`. [yearConstants.xml:499](../../direct-file/backend/src/main/resources/tax/yearConstants.xml#L499)
- `/ordinaryRateSingleBracket3BaseTax` = `5426`. [yearConstants.xml:510](../../direct-file/backend/src/main/resources/tax/yearConstants.xml#L510) · `/ordinaryRateSingleBracket4Ceiling` = `191950`. [yearConstants.xml:521](../../direct-file/backend/src/main/resources/tax/yearConstants.xml#L521)
- `/ordinaryRateSingleBracket4BaseTax` = `17168.50`. [yearConstants.xml:532](../../direct-file/backend/src/main/resources/tax/yearConstants.xml#L532) · `/ordinaryRateSingleBracket5Ceiling` = `243725`. [yearConstants.xml:543](../../direct-file/backend/src/main/resources/tax/yearConstants.xml#L543)
- `/ordinaryRateSingleBracket5BaseTax` = `39110.50`. [yearConstants.xml:554](../../direct-file/backend/src/main/resources/tax/yearConstants.xml#L554) · `/ordinaryRateSingleBracket6Ceiling` = `609350`. [yearConstants.xml:565](../../direct-file/backend/src/main/resources/tax/yearConstants.xml#L565)
- `/ordinaryRateSingleBracket6BaseTax` = `55678.50`. [yearConstants.xml:576](../../direct-file/backend/src/main/resources/tax/yearConstants.xml#L576) · `/ordinaryRateSingleBracket7BaseTax` = `183647.25`. [yearConstants.xml:587](../../direct-file/backend/src/main/resources/tax/yearConstants.xml#L587)
- `/ordinaryRateMfsBracket1Ceiling` = `11600`. [yearConstants.xml:598](../../direct-file/backend/src/main/resources/tax/yearConstants.xml#L598) · `/ordinaryRateMfsBracket2Ceiling` = `47150`. [yearConstants.xml:609](../../direct-file/backend/src/main/resources/tax/yearConstants.xml#L609)
- `/ordinaryRateMfsBracket2BaseTax` = `1160`. [yearConstants.xml:620](../../direct-file/backend/src/main/resources/tax/yearConstants.xml#L620) · `/ordinaryRateMfsBracket3Ceiling` = `100525`. [yearConstants.xml:631](../../direct-file/backend/src/main/resources/tax/yearConstants.xml#L631)
- `/ordinaryRateMfsBracket3BaseTax` = `5426`. [yearConstants.xml:642](../../direct-file/backend/src/main/resources/tax/yearConstants.xml#L642) · `/ordinaryRateMfsBracket4Ceiling` = `191950`. [yearConstants.xml:653](../../direct-file/backend/src/main/resources/tax/yearConstants.xml#L653)
- `/ordinaryRateMfsBracket4BaseTax` = `17168.50`. [yearConstants.xml:664](../../direct-file/backend/src/main/resources/tax/yearConstants.xml#L664) · `/ordinaryRateMfsBracket5Ceiling` = `243725`. [yearConstants.xml:675](../../direct-file/backend/src/main/resources/tax/yearConstants.xml#L675)
- `/ordinaryRateMfsBracket5BaseTax` = `39110.50`. [yearConstants.xml:686](../../direct-file/backend/src/main/resources/tax/yearConstants.xml#L686) · `/ordinaryRateMfsBracket6Ceiling` = `365600`. [yearConstants.xml:697](../../direct-file/backend/src/main/resources/tax/yearConstants.xml#L697)
- `/ordinaryRateMfsBracket6BaseTax` = `55678.50`. [yearConstants.xml:708](../../direct-file/backend/src/main/resources/tax/yearConstants.xml#L708) · `/ordinaryRateMfsBracket7BaseTax` = `98334.75`. [yearConstants.xml:719](../../direct-file/backend/src/main/resources/tax/yearConstants.xml#L719)
- `/standardDeductionSingle` = `14600`. [yearConstants.xml:730](../../direct-file/backend/src/main/resources/tax/yearConstants.xml#L730) · `/standardDeductionMfj` = `29200`. [yearConstants.xml:741](../../direct-file/backend/src/main/resources/tax/yearConstants.xml#L741)
- `/standardDeductionHoh` = `21900`. [yearConstants.xml:752](../../direct-file/backend/src/main/resources/tax/yearConstants.xml#L752) · `/additionalStandardDeductionUnmarried` = `1950`. [yearConstants.xml:763](../../direct-file/backend/src/main/resources/tax/yearConstants.xml#L763)
- `/additionalStandardDeductionMarried` = `1550`. [yearConstants.xml:774](../../direct-file/backend/src/main/resources/tax/yearConstants.xml#L774) · `/dependentStandardDeductionMinimum` = `1300`. [yearConstants.xml:785](../../direct-file/backend/src/main/resources/tax/yearConstants.xml#L785)
- `/dependentStandardDeductionEarnedIncomeAddOn` = `450`. [yearConstants.xml:796](../../direct-file/backend/src/main/resources/tax/yearConstants.xml#L796)

## Dead stubs

No other fact depends on these single-literal formulas. Replacing them alone does not change other graph results.

- `/pdfNone` = `none`. [cdcc.xml:891](../../direct-file/backend/src/main/resources/tax/cdcc.xml#L891) · `/cdccMaxAllowedCreditWithOneQP` = `1050`. [cdcc.xml:3715](../../direct-file/backend/src/main/resources/tax/cdcc.xml#L3715)
- `/cdccMaxAllowedCreditWithTwoQP` = `2100`. [cdcc.xml:3722](../../direct-file/backend/src/main/resources/tax/cdcc.xml#L3722) · `/cdccMinAllowedPercentageTY2024` = `20`. [cdcc.xml:3729](../../direct-file/backend/src/main/resources/tax/cdcc.xml#L3729)
- `/cdccMaxAllowedPercentageTY2024` = `35`. [cdcc.xml:3736](../../direct-file/backend/src/main/resources/tax/cdcc.xml#L3736) · `/irsPhoneNumber` = `800-829-1040`. [constants.xml:157](../../direct-file/backend/src/main/resources/tax/constants.xml#L157)
- `/signaturePinEnteredByCode` = `Taxpayer`. [constants.xml:775](../../direct-file/backend/src/main/resources/tax/constants.xml#L775) · `/apfForm1099MiscPayer` = `State of Alaska`. [constants.xml:836](../../direct-file/backend/src/main/resources/tax/constants.xml#L836)
- `/grossIncomeLimit` = `5050`. [familyAndHousehold.xml:2664](../../direct-file/backend/src/main/resources/tax/familyAndHousehold.xml#L2664) · `/MFSFilingThresholdAmount` = `5`. [filers.xml:3865](../../direct-file/backend/src/main/resources/tax/filers.xml#L3865)
- `/flowTrue` = `true`. [flow.xml:307](../../direct-file/backend/src/main/resources/tax/flow.xml#L307) · `/flowFalse` = `false`. [flow.xml:315](../../direct-file/backend/src/main/resources/tax/flow.xml#L315)
- `/isBeforeFederalTaxDeadline` = `true`. [flow.xml:765](../../direct-file/backend/src/main/resources/tax/flow.xml#L765) · `/w2MinAmount` = `600`. [formW2s.xml:288](../../direct-file/backend/src/main/resources/tax/formW2s.xml#L288)
- `/qualifiedDividends` = `0`. [income.xml:486](../../direct-file/backend/src/main/resources/tax/income.xml#L486) · `/iraDistributions` = `0`. [income.xml:508](../../direct-file/backend/src/main/resources/tax/income.xml#L508)
- `/capitalGainsScheduleDNotRequired` = `false`. [income.xml:686](../../direct-file/backend/src/main/resources/tax/income.xml#L686) · `/minimumInterestIncome` = `10`. [interest.xml:194](../../direct-file/backend/src/main/resources/tax/interest.xml#L194)
- `/1095As/*/slcspPremiumPlaceholderJan` = `0`. [ptc.xml:5498](../../direct-file/backend/src/main/resources/tax/ptc.xml#L5498) · `/1095As/*/slcspPremiumPlaceholderFeb` = `0`. [ptc.xml:5505](../../direct-file/backend/src/main/resources/tax/ptc.xml#L5505)
- `/1095As/*/slcspPremiumPlaceholderMar` = `0`. [ptc.xml:5512](../../direct-file/backend/src/main/resources/tax/ptc.xml#L5512) · `/1095As/*/slcspPremiumPlaceholderApr` = `0`. [ptc.xml:5519](../../direct-file/backend/src/main/resources/tax/ptc.xml#L5519)
- `/1095As/*/slcspPremiumPlaceholderMay` = `0`. [ptc.xml:5526](../../direct-file/backend/src/main/resources/tax/ptc.xml#L5526) · `/1095As/*/slcspPremiumPlaceholderJun` = `0`. [ptc.xml:5533](../../direct-file/backend/src/main/resources/tax/ptc.xml#L5533)
- `/1095As/*/slcspPremiumPlaceholderJul` = `0`. [ptc.xml:5540](../../direct-file/backend/src/main/resources/tax/ptc.xml#L5540) · `/1095As/*/slcspPremiumPlaceholderAug` = `0`. [ptc.xml:5547](../../direct-file/backend/src/main/resources/tax/ptc.xml#L5547)
- `/1095As/*/slcspPremiumPlaceholderSep` = `0`. [ptc.xml:5554](../../direct-file/backend/src/main/resources/tax/ptc.xml#L5554) · `/1095As/*/slcspPremiumPlaceholderOct` = `0`. [ptc.xml:5561](../../direct-file/backend/src/main/resources/tax/ptc.xml#L5561)
- `/1095As/*/slcspPremiumPlaceholderNov` = `0`. [ptc.xml:5568](../../direct-file/backend/src/main/resources/tax/ptc.xml#L5568) · `/1095As/*/slcspPremiumPlaceholderDec` = `0`. [ptc.xml:5575](../../direct-file/backend/src/main/resources/tax/ptc.xml#L5575)
- `/saversMaxCreditAmountNotMFJ` = `1000`. [saversCredits.xml:925](../../direct-file/backend/src/main/resources/tax/saversCredits.xml#L925) · `/maximumSocialSecurityBenefitsRepaidSupported` = `3000`. [socialSecurity.xml:199](../../direct-file/backend/src/main/resources/tax/socialSecurity.xml#L199)
- `/socialSecurityLumpSum` = `false`. [socialSecurity.xml:892](../../direct-file/backend/src/main/resources/tax/socialSecurity.xml#L892) · `/qualifiedBusinessIncomeDeduction` = `0`. [taxCalculations.xml:170](../../direct-file/backend/src/main/resources/tax/taxCalculations.xml#L170)
- `/form8814Included` = `false`. [taxCalculations.xml:250](../../direct-file/backend/src/main/resources/tax/taxCalculations.xml#L250) · `/form4972Included` = `false`. [taxCalculations.xml:258](../../direct-file/backend/src/main/resources/tax/taxCalculations.xml#L258)
- `/formOtherIncluded` = `false`. [taxCalculations.xml:266](../../direct-file/backend/src/main/resources/tax/taxCalculations.xml#L266) · `/otherFormName` = `""`. [taxCalculations.xml:274](../../direct-file/backend/src/main/resources/tax/taxCalculations.xml#L274)
- `/line21OfSchedule2` = `0`. [taxCalculations.xml:1388](../../direct-file/backend/src/main/resources/tax/taxCalculations.xml#L1388) · `/otherFormWithholding` = `0`. [taxCalculations.xml:1448](../../direct-file/backend/src/main/resources/tax/taxCalculations.xml#L1448)
- `/form8888Attached` = `false`. [taxCalculations.xml:1624](../../direct-file/backend/src/main/resources/tax/taxCalculations.xml#L1624) · `/appliedToNextYearEstimated` = `0`. [taxCalculations.xml:1632](../../direct-file/backend/src/main/resources/tax/taxCalculations.xml#L1632)
- `/minimumUnemploymentCompensation` = `10`. [unemployment.xml:833](../../direct-file/backend/src/main/resources/tax/unemployment.xml#L833) · `/resubmissionDeadline` = `2025-04-20`. [yearConstants.xml:18](../../direct-file/backend/src/main/resources/tax/yearConstants.xml#L18)
- `/saversCreditOctDateForSameYearContribution` = `16`. [yearConstants.xml:54](../../direct-file/backend/src/main/resources/tax/yearConstants.xml#L54) · `/hsaExcessContributionsPenalty` = `6%`. [yearConstants.xml:66](../../direct-file/backend/src/main/resources/tax/yearConstants.xml#L66)
- `/hdhpMinAnnualDeductibleSelf` = `1600`. [yearConstants.xml:146](../../direct-file/backend/src/main/resources/tax/yearConstants.xml#L146) · `/hdhpMinAnnualDeductibleFamily` = `3200`. [yearConstants.xml:157](../../direct-file/backend/src/main/resources/tax/yearConstants.xml#L157)
- `/hdhpMaxOOPExpensesSelf` = `8050`. [yearConstants.xml:168](../../direct-file/backend/src/main/resources/tax/yearConstants.xml#L168) · `/hdhpMaxOOPExpensesFamily` = `16100`. [yearConstants.xml:179](../../direct-file/backend/src/main/resources/tax/yearConstants.xml#L179)
- `/hsaForm5498DueDate` = `2025-06-02`. [yearConstants.xml:190](../../direct-file/backend/src/main/resources/tax/yearConstants.xml#L190)

## Incomplete facts in the total-tax closure

### [cdcc.xml](../../direct-file/backend/src/main/resources/tax/cdcc.xml)

- `/writableCdccHasQualifyingExpenses`, `/cdccCombatPayElection`, `/cdccCombatPayElectionForBenefits`, `/form2441Line27ExpenseCap`
- `/writableCdccCarryoverAmountFromPriorTaxYear`, `/writableHasCdccForfeitedCredits`, `/writableCdccTotalQualifiedDependentCareExpenses`, `/writableCdccForfeitedCredits`
- `/form2441Line18Income`, `/form2441Line19Income`, `/writablePrimaryFilerDependentCarePlanMaximum`, `/writableSecondaryFilerDependentCarePlanMaximum`
- `/hasMfjSpouseEarnedIncome`, `/cdccNetAllowableAmount`, `/cdccSmallerOfTotalQualifyingExpensesAmount`

### [ctcOdc.xml](../../direct-file/backend/src/main/resources/tax/ctcOdc.xml)

- `/ctcOdcDisqualifiedForImproperClaims`, `/receivedImproperClaims`, `/receivedImproperClaimsNotice`, `/improperClaimsNoticeExpired`
- `/hasFiledCtcOdcSinceNoticeExpired`, `/hadCtcOdcImproperClaimsBan`

### [educatorAdjustment.xml](../../direct-file/backend/src/main/resources/tax/educatorAdjustment.xml)

- `/primaryEducatorExpensesWritable`, `/secondaryEducatorExpensesWritable`

### [elderlyAndDisabled.xml](../../direct-file/backend/src/main/resources/tax/elderlyAndDisabled.xml)

- `/filers/*/arePaymentsTaxDisabilityIncome` (2/2 items), `/filers/*/isRetOnPermOrTotalDisability` (2/2 items), `/filers/*/employerHasMandatoryRetirementAge` (2/2 items), `/filers/*/hasMetEmployerMandatoryRetirementAge` (2/2 items)
- `/filers/*/writableTotalTaxableDisabilityAmount` (2/2 items), `/isQualifiedForEdcBasedOnNonTaxablePayments`, `/writableEdcSelfReportedNonTaxablePaymentAmount`, `/writableHasSelfReportedNonTaxablePayments`
- `/hasSelfReportedNonTaxablePayments`, `/edcExemptionAmount`, `/edcMagiCalc`, `/edcMagi`
- `/edcHalfMagi`, `/edcAdjustedCreditAmount`, `/edcNetCreditAmountCalc`, `/edcNetCreditAmount`
- `/hasEdcNetCreditAmount`, `/netEdcAmount`

### [filers.xml](../../direct-file/backend/src/main/resources/tax/filers.xml)

- `/filers/*/dateOfBirth` (1/2 items), `/filers/*/dayBeforeDateOfBirth` (1/2 items), `/filers/*/ageCalculatedDayBeforeDOB` (1/2 items), `/filers/*/age` (1/2 items)
- `/filers/*/isStudent` (2/2 items), `/filers/*/isDisabled` (2/2 items), `/filers/*/isStudentOrDisabled` (2/2 items), `/filers/*/age65OrOlder` (1/2 items)
- `/filers/*/age55OrOlder` (1/2 items), `/filers/*/isBlind` (1/2 items), `/filers/*/canBeClaimed` (1/2 items), `/filers/*/potentialClaimerMustFile` (2/2 items)
- `/filers/*/potentialClaimerDidFile` (2/2 items), `/primaryFilerPotentialClaimerFiledOnlyForRefund`, `/filers/*/willBeClaimed` (2/2 items), `/MFJDependentsFilingForCredits`
- `/MFJClaimingRefundOnly`, `/flowMFJSpouseFilingRequirementSubsection`, `/MFJRequiredToFile`, `/filers/*/isUsCitizenFullYear` (2/2 items)
- `/filers/*/writableCitizenAtEndOfTaxYear` (2/2 items), `/filers/*/citizenAtEndOfTaxYear` (2/2 items), `/filers/*/writableIsNoncitizenResidentFullYear` (2/2 items), `/filers/*/isNoncitizenResidentFullYear` (2/2 items)
- `/filers/*/writableIsNational` (2/2 items), `/filers/*/isNational` (2/2 items), `/filerResidenceAndIncomeState`, `/livedInAk`
- `/livedInHi`, `/secondaryFilerDateOfDeath`, `/secondaryFilerAgeDuringDeathYear`, `/secondaryFilerAgeDayBeforeDeath`
- `/MFJDeceasedSpouseReachedAge65ForStandardD`, `/MFSSpouseFilingReturnDerived`, `/MFSSpouseFilingReturn`, `/MFSLivingSpouseFilingReturn`
- `/MFSDeceasedSpouseFilingReturn`, `/MFSSpouseHasGrossIncome`, `/MFSSpouse65OrOlder`, `/MFSSpouseProvidesNoBenefits`
- `/secondaryFilerResidencyEligibleForMFJ`, `/livedTogetherAllYearWithSpouse`, `/spouseLivedTogetherMonths`, `/livedTogetherSixMonthsOrLess`
- `/livedTogetherMoreThanSixMonths`, `/writableLivedApartLastSixMonths`, `/livedApartLastSixMonths`, `/livedApartAllYear`
- `/maritalStatus`, `/isMarried`, `/isWidowed`, `/isWidowedInTaxYear`
- `/yearOfSpouseDeath`, `/eitherFilerUSCitizenOrNational`, `/primaryFilerIsCitizenOrNational`, `/secondaryFilerIsCitizenOrNational`
- `/filers/*/isUnder18` (1/2 items), `/filers/*/isEligibleForSaversCredit` (2/2 items), `/filers/*/cdccQualifyingExpenseAmount` (2/2 items), `/filers/*/writableCdccQualifyingExpenseAmount` (2/2 items)
- `/filers/*/cdccHasDependentCareExpenses` (2/2 items), `/filers/*/cdccHadExpensesPaidToQualifyingProvider` (2/2 items), `/filers/*/cdccHasQualifyingExpenses` (2/2 items)

### [filingStatus.xml](../../direct-file/backend/src/main/resources/tax/filingStatus.xml)

- `/eligibleForMFJ`, `/eligibleForMFS`, `/filingStatusChoice`, `/maritalStatusAllowsFilingMarried`

### [form1099Misc.xml](../../direct-file/backend/src/main/resources/tax/form1099Misc.xml)

- `/form1099Miscs`, `/alaskaPfd1099s`

### [form1099Rs.xml](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml)

- `/form1099Rs`, `/primaryFiler1099Rs`, `/secondaryFiler1099Rs`, `/primaryFiler1099RsReportedOnSaversCredit`
- `/secondaryFiler1099RsReportedOnSaversCredit`, `/form1099RsWithTaxFreePensionRollover`, `/form1099RsWithPartlyTaxablePension`, `/form1099RsWithFullyTaxablePension`

### [formW2s.xml](../../direct-file/backend/src/main/resources/tax/formW2s.xml)

- `/formW2s/*/writableDependentCareBenefits` (1/1 items), `/formW2s/*/457bIsGovernmentalPlan` (1/1 items), `/formW2s/*/401kDeferrals` (1/1 items), `/formW2s/*/401kDeferralsRounded` (1/1 items)
- `/formW2s/*/403bDeferrals` (1/1 items), `/formW2s/*/403bDeferralsRounded` (1/1 items), `/formW2s/*/sarsepDeferrals` (1/1 items), `/formW2s/*/sarsepDeferralsRounded` (1/1 items)
- `/formW2s/*/457bDeferrals` (1/1 items), `/formW2s/*/457bDeferralsRounded` (1/1 items), `/formW2s/*/501c18Deferrals` (1/1 items), `/formW2s/*/501c18DeferralsRounded` (1/1 items)
- `/formW2s/*/writableCombatPay` (1/1 items), `/formW2s/*/simpleContributions` (1/1 items), `/formW2s/*/simpleContributionsRounded` (1/1 items), `/formW2s/*/employerHsaContributions` (1/1 items)
- `/formW2s/*/roth401kContributions` (1/1 items), `/formW2s/*/roth401kContributionsRounded` (1/1 items), `/formW2s/*/roth403bContributions` (1/1 items), `/formW2s/*/roth403bContributionsRounded` (1/1 items)
- `/formW2s/*/roth457bContributions` (1/1 items), `/formW2s/*/roth457bContributionsRounded` (1/1 items)

### [hsa.xml](../../direct-file/backend/src/main/resources/tax/hsa.xml)

- `/filers/*/writablePrimaryFilerHasMadeContributionsToHsa` (2/2 items), `/filers/*/primaryFilerMayHaveOnlyNonW2Contributions` (1/2 items), `/filers/*/primaryFilerHasNonW2ContributionsInTy` (1/2 items), `/filers/*/writableSecondaryFilerHasMadeContributionsToHsa` (2/2 items)
- `/filers/*/primaryFilerHasMadeContributionsToHsa` (1/2 items), `/filers/*/flowSkipToHsaTestingPeriodContributionCheck` (1/2 items), `/hasHsaMedicalSavingsAccountType`, `/hasHsaMedicalSavingsAccountTypeDerived`
- `/writableHasHsaExcessContributionsPreviousYear`, `/hasHsaExcessContributionsPreviousYear`, `/skipToHsaExcessContributions`, `/writableHasHsaWithdrawnExcessContributionsYesNo`
- `/hasHsaWithdrawnExcessContributionsYesNo`, `/flowKnockoutHsaExcessContributions`, `/flowKnockoutHsaMedicalSavingsAccountType`, `/filers/*/hasMadeContributionsToHsa` (1/2 items)
- `/filers/*/mayHaveHsaContributions` (1/2 items), `/filers/*/mayHaveHsaContributionsNotConsideringKos` (1/2 items), `/filersWithHsa`, `/filersWithHsaContributions`
- `/bothFilersHaveHsa`, `/someFilerHadNonW2HsaActivity`, `/someFilerHadNonEmployerHsaActivity`, `/flowShowHsaPrimaryYesNo`
- `/writablePrimaryFilerHadNonW2HsaActivity`, `/primaryFilerHadNonW2HsaActivity`, `/writableSecondaryFilerHadNonW2HsaActivity`, `/secondaryFilerHadNonW2HsaActivity`
- `/someFilerHasSomeHsaActivityNotConsideringKos`, `/filers/*/hsaHdhpCoverageStatus` (2/2 items), `/filers/*/hsaHdhpCoverageStatusDerived` (2/2 items), `/filers/*/wasEligibleToMakeHsaContributionsAllYear` (2/2 items)
- `/filers/*/flowShouldAskForHsaHdhpCoverageType` (2/2 items), `/filers/*/hsaTotalContributionLimit` (2/2 items), `/filers/*/hsaContributionLimitLessLine11` (2/2 items), `/filers/*/hsaTotalDeductibleAmount` (2/2 items)
- `/hsaTotalDeductibleAmount`, `/filers/*/additionToHsaContributionLimit` (2/2 items), `/filers/*/hasSelfOnlyHdhp` (2/2 items), `/filers/*/hasFamilyHdhp` (2/2 items)
- `/filers/*/isCoveredByFamilyHdhp` (2/2 items), `/filers/*/isCoveredBySelfOnlyHdhp` (2/2 items), `/filers/*/hsaBaseContributionLimit` (2/2 items), `/filers/*/hsaInitialContributionLimit` (2/2 items)
- `/filers/*/hasHdhpCoverageAllYear` (2/2 items), `/hsaPrimaryFilerContributionTotalLessAddition`, `/hsaPrimaryFilerAllocatedContributionLimit`, `/hsaSecondaryFilerAllocatedContributionLimit`
- `/filers/*/hsaAllocatedContributionLimit` (2/2 items), `/filers/*/hsaContributionLimitLessAddition` (2/2 items), `/filers/*/hsaContributionLimitLessMsaContributions` (2/2 items), `/filers/*/enrolledInMedicare` (2/2 items)
- `/filers/*/enrolledInMedicareDerived` (2/2 items), `/filers/*/flowEnrolledInMedicarePartOfYear` (2/2 items), `/filers/*/flowNotEnrolledInHdhp` (2/2 items), `/filers/*/flowEnrolledInMedicareAllYear` (2/2 items)
- `/filers/*/typeOfHdhp` (2/2 items), `/filers/*/typeOfHdhpDerived` (2/2 items), `/filers/*/writableHsaNonemployerContributionsTaxYear` (2/2 items), `/filers/*/writableHsaNonemployerContributionsTaxYearPlusOne` (2/2 items)

### [income.xml](../../direct-file/backend/src/main/resources/tax/income.xml)

- `/writableMfsSpouseEarnedIncome`, `/mfsSpouseEarnedIncome`

### [ptc.xml](../../direct-file/backend/src/main/resources/tax/ptc.xml)

- `/mayNeedToFileForm8962`, `/uniqueCircumstancesIsComplete`, `/dependentTpSelfEnrolled`, `/dependentTpEnrolledSomeoneElse`
- `/writableDependentTpOtherMembersArePartOfDifferentTaxFamily`, `/dependentTpOtherMembersArePartOfDifferentTaxFamily`, `/dependentTpNeedToCollectMoreInfo`, `/ptcDependentTpNotClaimedAndOnlyEnrolledSelf`
- `/ptcDependentTpOnlyEnrolledOthersAndNotPartOfDifferentTaxFamily`, `/ptcDependentTpNotClaimedEnrolledSelfAndOthersNotPartOfDifferentTaxFamily`, `/writableHasPtcQualifyingPlan`, `/hasPtcQualifyingPlan`
- `/writableHasAdvancedPtc`, `/hasAdvancedPtc`, `/applicableTaxPayerOrHasAptc`, `/federalPovertyLocation`
- `/federalPovertyLineLocationIsAlaska`, `/federalPovertyLineLocationIsHawaii`, `/federalPovertyLineLocationIsOther`, `/federalPovertyLineMagicNumberStartingNumber`
- `/federalPovertyLineMagicNumberIncrement`, `/federalPovertyLevelThreshold`, `/federalPovertyLevelThresholdAsARational`, `/householdIncomeAsPercent`
- `/applicableFigure`, `/ptcAnnualContributionAmount`, `/ptcMontlyContributionAmount`, `/isBelow100PercentFederalPovertyLevel`
- `/notPtcApplicableTaxPayer`, `/potentiallyApplicableTaxPayer`, `/writableHasMfsException`, `/hasMfsException`
- `/writableClaimingMfsExceptionForFourthStraightYear`, `/claimingMfsExceptionForFourthStraightYear`, `/maybeApplicableTpAndNoAptcAndBelow100PovertyThreshold`, `/writableBelow100ThresholdAndNotEligibleForMedicaidBecauseOfImmigrationStatus`
- `/below100ThresholdAndNotEligibleForMedicaidBecauseOfImmigrationStatus`, `/1095As`, `/ptcCanReportAnnualTotals`, `/totalPtcAnnualPremium`
- `/totalAnnualSlcspPremium`, `/totalAnnualAptcAmount`, `/annualMaxPremiumAssitance`, `/annualPtcAllowed`
- `/needsToFileForm8962Monthly`, `/hasActive1095APolicyInJan`, `/hasActive1095APolicyInFeb`, `/hasActive1095APolicyInMar`
- `/hasActive1095APolicyInApr`, `/hasActive1095APolicyInMay`, `/hasActive1095APolicyInJun`, `/hasActive1095APolicyInJul`
- `/hasActive1095APolicyInAug`, `/hasActive1095APolicyInSep`, `/hasActive1095APolicyInOct`, `/hasActive1095APolicyInNov`
- `/hasActive1095APolicyInDec`, `/monthlyPtcPremiumForJan`, `/monthlyPtcPremiumForFeb`, `/monthlyPtcPremiumForMar`
- `/monthlyPtcPremiumForApr`, `/monthlyPtcPremiumForMay`, `/monthlyPtcPremiumForJun`, `/monthlyPtcPremiumForJul`
- `/monthlyPtcPremiumForAug`, `/monthlyPtcPremiumForSep`, `/monthlyPtcPremiumForOct`, `/monthlyPtcPremiumForNov`
- `/monthlyPtcPremiumForDec`, `/monthlyPtcSlcspPremiumForJan`, `/monthlyPtcSlcspPremiumForFeb`, `/monthlyPtcSlcspPremiumForMar`
- `/monthlyPtcSlcspPremiumForApr`, `/monthlyPtcSlcspPremiumForMay`, `/monthlyPtcSlcspPremiumForJun`, `/monthlyPtcSlcspPremiumForJul`
- `/monthlyPtcSlcspPremiumForAug`, `/monthlyPtcSlcspPremiumForSep`, `/monthlyPtcSlcspPremiumForOct`, `/monthlyPtcSlcspPremiumForNov`
- `/monthlyPtcSlcspPremiumForDec`, `/monthlyPtcContributionAmountForJan`, `/monthlyPtcContributionAmountForFeb`, `/monthlyPtcContributionAmountForMar`
- `/monthlyPtcContributionAmountForApr`, `/monthlyPtcContributionAmountForMay`, `/monthlyPtcContributionAmountForJun`, `/monthlyPtcContributionAmountForJul`
- `/monthlyPtcContributionAmountForAug`, `/monthlyPtcContributionAmountForSep`, `/monthlyPtcContributionAmountForOct`, `/monthlyPtcContributionAmountForNov`
- `/monthlyPtcContributionAmountForDec`, `/monthlyPtcMaxPremiumAssitanceForJan`, `/monthlyPtcMaxPremiumAssitanceForFeb`, `/monthlyPtcMaxPremiumAssitanceForMar`
- `/monthlyPtcMaxPremiumAssitanceForApr`, `/monthlyPtcMaxPremiumAssitanceForMay`, `/monthlyPtcMaxPremiumAssitanceForJun`, `/monthlyPtcMaxPremiumAssitanceForJul`
- `/monthlyPtcMaxPremiumAssitanceForAug`, `/monthlyPtcMaxPremiumAssitanceForSep`, `/monthlyPtcMaxPremiumAssitanceForOct`, `/monthlyPtcMaxPremiumAssitanceForNov`
- `/monthlyPtcMaxPremiumAssitanceForDec`, `/monthlyPtcAllowedForJan`, `/monthlyPtcAllowedForFeb`, `/monthlyPtcAllowedForMar`
- `/monthlyPtcAllowedForApr`, `/monthlyPtcAllowedForMay`, `/monthlyPtcAllowedForJun`, `/monthlyPtcAllowedForJul`
- `/monthlyPtcAllowedForAug`, `/monthlyPtcAllowedForSep`, `/monthlyPtcAllowedForOct`, `/monthlyPtcAllowedForNov`
- `/monthlyPtcAllowedForDec`, `/monthlyAptcPremiumForJan`, `/monthlyAptcPremiumForFeb`, `/monthlyAptcPremiumForMar`
- `/monthlyAptcPremiumForApr`, `/monthlyAptcPremiumForMay`, `/monthlyAptcPremiumForJun`, `/monthlyAptcPremiumForJul`
- `/monthlyAptcPremiumForAug`, `/monthlyAptcPremiumForSep`, `/monthlyAptcPremiumForOct`, `/monthlyAptcPremiumForNov`
- `/monthlyAptcPremiumForDec`, `/totalPtcAmountAllowed`, `/totalAptcAmountTaken`, `/netPtcAmount`
- `/netPtcAmountIsNegative`, `/netPtcAmountWhenNegative`, `/ptcRepaymentLimitation`

### [saversCredits.xml](../../direct-file/backend/src/main/resources/tax/saversCredits.xml)

- `/primaryFilerIraAndAbleContributions`, `/primaryFilersDeferralsAndContributions`, `/primaryFilerTotalContributions`, `/primaryFilerTotalContributionsLessDistributions`
- `/primaryFilerMaxCreditCalc`, `/combinedCreditLimit`, `/ratioedCombinedCreditLimit`

### [standardDeduction.xml](../../direct-file/backend/src/main/resources/tax/standardDeduction.xml)

- `/secondaryFilerIs65OrOlderForDeduction`

### [studentLoanAdjustment.xml](../../direct-file/backend/src/main/resources/tax/studentLoanAdjustment.xml)

- `/studentLoansQualify`, `/studentLoanInterestAmount`, `/studentLoanAmountPhaseOutAmount`


## Rational multiplied into Dollar

- `/cdccCareExpensesDecimalAmount`. [cdcc.xml:2348](../../direct-file/backend/src/main/resources/tax/cdcc.xml#L2348)
- `/roundedDependentCreditMagiAboveThreshold`. [ctcOdc.xml:365](../../direct-file/backend/src/main/resources/tax/ctcOdc.xml#L365)
- `/dependentCreditPhaseout`. [ctcOdc.xml:390](../../direct-file/backend/src/main/resources/tax/ctcOdc.xml#L390)
- `/edcHalfMagi`. [elderlyAndDisabled.xml:1334](../../direct-file/backend/src/main/resources/tax/elderlyAndDisabled.xml#L1334)
- `/netEdcAmount`. [elderlyAndDisabled.xml:1416](../../direct-file/backend/src/main/resources/tax/elderlyAndDisabled.xml#L1416)
- `/householdIncomeAsPercent`. [ptc.xml:1392](../../direct-file/backend/src/main/resources/tax/ptc.xml#L1392)
- `/applicableFigure`. [ptc.xml:1476](../../direct-file/backend/src/main/resources/tax/ptc.xml#L1476)
- `/ptcAnnualContributionAmount`. [ptc.xml:1671](../../direct-file/backend/src/main/resources/tax/ptc.xml#L1671)
- `/ratioedCombinedCreditLimit`. [saversCredits.xml:1022](../../direct-file/backend/src/main/resources/tax/saversCredits.xml#L1022)
- `/roundedTaxableIncome`. [taxCalculations.xml:282](../../direct-file/backend/src/main/resources/tax/taxCalculations.xml#L282)
- `/tentativeTaxFromTaxableIncome`. [taxCalculations.xml:424](../../direct-file/backend/src/main/resources/tax/taxCalculations.xml#L424)

## Add and Subtract mixing Rational and Dollar

These operations convert Rational to Dollar through Float. [Add.scala](../../direct-file/fact-graph-scala/shared/src/main/scala/gov/irs/factgraph/compnodes/Add.scala#L167), [Subtract.scala](../../direct-file/fact-graph-scala/shared/src/main/scala/gov/irs/factgraph/compnodes/Subtract.scala#L177)

None.

## Descriptions that flag unsupported scope

- `/dependentCreditMagi` (out of scope). [ctcOdc.xml:1474](../../direct-file/backend/src/main/resources/tax/ctcOdc.xml#L1474)
- `/eitc8862Required` (out of scope). [eitc.xml:1580](../../direct-file/backend/src/main/resources/tax/eitc.xml#L1580)
- `/familyAndHousehold/*/bornAndDiedInTaxYearWithoutTin` (not supported). [familyAndHousehold.xml:668](../../direct-file/backend/src/main/resources/tax/familyAndHousehold.xml#L668)
- `/form1099Rs/*/causesRolloverKO` (out of scope). [form1099Rs.xml:531](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml#L531)
- `/form1099Rs/*/causesRetirementTaxableAmountNotDeterminedNotCheckedTaxableAmountBlankKO` (out of scope). [form1099Rs.xml:978](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml#L978)
- `/form1099Rs/*/causesRetirementCapitalGainKO` (out of scope). [form1099Rs.xml:1094](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml#L1094)
- `/form1099Rs/*/causesRetirementTotalDistributionKO` (out of scope). [form1099Rs.xml:1187](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml#L1187)
- `/form1099Rs/*/causesRetirementBox8ValueKO` (out of scope). [form1099Rs.xml:1926](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml#L1926)
- `/form1099Rs/*/causesRetirementBox8PercentageKO` (out of scope). [form1099Rs.xml:2003](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml#L2003)
- `/form1099Rs/*/causesRetirementBox9aPercentageKO` (out of scope). [form1099Rs.xml:2092](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml#L2092)
- `/form1099Rs/*/causesRetirementAmountAllocableToIRRKO` (out of scope). [form1099Rs.xml:2217](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml#L2217)
- `/flowKnockoutRetirementAmountAllocableToIRR` (out of scope). [form1099Rs.xml:2256](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml#L2256)
- `/form1099Rs/*/causesRetirementNetUnrealizedAppreciation` (out of scope). [form1099Rs.xml:3093](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml#L3093)
- `/form1099Rs/*/causesQualifiedEarlyDistributionKO` (out of scope). [form1099Rs.xml:3283](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml#L3283)
- `/formW2s/*/causesAllocatedTipsKO` (out of scope). [formW2s.xml:1582](../../direct-file/backend/src/main/resources/tax/formW2s.xml#L1582)
- `/formW2s/*/causesDependentCareBenefitsKO` (out of scope). [formW2s.xml:1615](../../direct-file/backend/src/main/resources/tax/formW2s.xml#L1615)
- `/primaryFilerUnreportedHouseholdWages` (OUT OF SCOPE). [income.xml:194](../../direct-file/backend/src/main/resources/tax/income.xml#L194)
- `/secondaryFilerUnreportedHouseholdWages` (OUT OF SCOPE). [income.xml:206](../../direct-file/backend/src/main/resources/tax/income.xml#L206)
- `/primaryFilerUnreportedTipIncome` (OUT OF SCOPE). [income.xml:234](../../direct-file/backend/src/main/resources/tax/income.xml#L234)
- `/secondaryFilerUnreportedTipIncome` (OUT OF SCOPE). [income.xml:246](../../direct-file/backend/src/main/resources/tax/income.xml#L246)
- `/primaryFilerMedicareWaiverPayments` (OUT OF SCOPE). [income.xml:274](../../direct-file/backend/src/main/resources/tax/income.xml#L274)
- `/secondaryFilerMedicareWaiverPayments` (OUT OF SCOPE). [income.xml:286](../../direct-file/backend/src/main/resources/tax/income.xml#L286)
- `/primaryFilerOtherEarnedIncome` (OUT OF SCOPE). [income.xml:389](../../direct-file/backend/src/main/resources/tax/income.xml#L389)
- `/secondaryFilerOtherEarnedIncome` (OUT OF SCOPE). [income.xml:402](../../direct-file/backend/src/main/resources/tax/income.xml#L402)
- `/qualifiedDividends` (OUT OF SCOPE). [income.xml:486](../../direct-file/backend/src/main/resources/tax/income.xml#L486)
- `/ordinaryDividends` (OUT OF SCOPE). [income.xml:497](../../direct-file/backend/src/main/resources/tax/income.xml#L497)
- `/iraDistributions` (OUT OF SCOPE). [income.xml:508](../../direct-file/backend/src/main/resources/tax/income.xml#L508)
- `/taxableIraDistributions` (OUT OF SCOPE). [income.xml:517](../../direct-file/backend/src/main/resources/tax/income.xml#L517)
- `/capitalGainsOrLosses` (OUT OF SCOPE). [income.xml:697](../../direct-file/backend/src/main/resources/tax/income.xml#L697)
