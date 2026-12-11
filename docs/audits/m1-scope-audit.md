# M1 scope audit

This report evaluates a synthetic TY2024 W-2 return. The static dependency closure includes alternate formula branches. Collection member completeness is checked for items present on this return.

## Key results

- `/agi` = 400000.00 (complete)
- `/taxableIncome` = 385400.00 (complete)
- `/totalTax` = 107065.00 (complete)
- `/totalPayments` = 91800.00 (complete)
- `/balanceDue` = 15265.00 (complete)

## Knockouts and submission blocks

### Fired

- `/flowIncomplete` [ui]. [flow.xml:662](../../direct-file/backend/src/main/resources/tax/flow.xml#L662)
- `/primaryFilerHasIncompleteFormW2s` [ui]. [formW2s.xml:352](../../direct-file/backend/src/main/resources/tax/formW2s.xml#L352)

### Unresolved (79)

- `/dependentsRequiredToFile` [tax-scope]. [ptc.xml:544](../../direct-file/backend/src/main/resources/tax/ptc.xml#L544) · `/filers/#49d4f1b3-79fb-50d4-8767-4c17580e4968/causesHsaMfsLine6Knockout` [tax-scope]. [hsa.xml:798](../../direct-file/backend/src/main/resources/tax/hsa.xml#L798)
- `/filers/#5899305f-1cb5-5eac-a179-02e23549c23e/causesHsaMfsLine6Knockout` [tax-scope]. [hsa.xml:798](../../direct-file/backend/src/main/resources/tax/hsa.xml#L798) · `/filers/#49d4f1b3-79fb-50d4-8767-4c17580e4968/hsaDistributionNotNormalKnockout` [tax-scope]. [hsa.xml:1205](../../direct-file/backend/src/main/resources/tax/hsa.xml#L1205)
- `/filers/#5899305f-1cb5-5eac-a179-02e23549c23e/hsaDistributionNotNormalKnockout` [tax-scope]. [hsa.xml:1205](../../direct-file/backend/src/main/resources/tax/hsa.xml#L1205) · `/flowIsKnockedOut` [tax-scope]. [flow.xml:10](../../direct-file/backend/src/main/resources/tax/flow.xml#L10)
- `/flowKnockoutBox15` [tax-scope]. [form1099Rs.xml:2567](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml#L2567) · `/flowKnockoutEarningsOnExcessContributions` [tax-scope]. [hsa.xml:1075](../../direct-file/backend/src/main/resources/tax/hsa.xml#L1075)
- `/flowKnockoutForDeathBenefitPaymentDate` [tax-scope]. [form1099Rs.xml:3360](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml#L3360) · `/flowKnockoutForPreTaxToPostTaxRollover` [tax-scope]. [form1099Rs.xml:639](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml#L639)
- `/flowKnockoutForRollover` [tax-scope]. [form1099Rs.xml:562](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml#L562) · `/flowKnockoutHasApplicableRegisteredDomesticPartnership` [tax-scope]. [filers.xml:4368](../../direct-file/backend/src/main/resources/tax/filers.xml#L4368)
- `/flowKnockoutHasRRTACodesInBox14NotInNY` [tax-scope]. [formW2s.xml:530](../../direct-file/backend/src/main/resources/tax/formW2s.xml#L530) · `/flowKnockoutHouseholdEmployee` [tax-scope]. [cdcc.xml:284](../../direct-file/backend/src/main/resources/tax/cdcc.xml#L284)
- `/flowKnockoutHsaDistributionCode` [tax-scope]. [hsa.xml:1243](../../direct-file/backend/src/main/resources/tax/hsa.xml#L1243) · `/flowKnockoutHsaDistributionFMV` [tax-scope]. [hsa.xml:2368](../../direct-file/backend/src/main/resources/tax/hsa.xml#L2368)
- `/flowKnockoutHsaDistributionsNotNormal` [tax-scope]. [hsa.xml:1227](../../direct-file/backend/src/main/resources/tax/hsa.xml#L1227) · `/flowKnockoutHsaExcessContributions` [tax-scope]. [hsa.xml:355](../../direct-file/backend/src/main/resources/tax/hsa.xml#L355)
- `/flowKnockoutHsaMedicalSavingsAccountType` [tax-scope]. [hsa.xml:368](../../direct-file/backend/src/main/resources/tax/hsa.xml#L368) · `/flowKnockoutHsaUnqualifiedDistributions` [tax-scope]. [hsa.xml:2330](../../direct-file/backend/src/main/resources/tax/hsa.xml#L2330)
- `/flowKnockoutMadeQualifiedHsaFundingDistribution` [tax-scope]. [hsa.xml:3482](../../direct-file/backend/src/main/resources/tax/hsa.xml#L3482) · `/flowKnockoutMFSLine6Check` [tax-scope]. [hsa.xml:805](../../direct-file/backend/src/main/resources/tax/hsa.xml#L805)
- `/flowKnockoutRetirementAmountAllocableToIRR` [tax-scope]. [form1099Rs.xml:2256](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml#L2256) · `/flowKnockoutRetirementCapitalGain` [tax-scope]. [form1099Rs.xml:1074](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml#L1074)
- `/flowKnockoutRetirementFactaFilingRequirement` [tax-scope]. [form1099Rs.xml:2680](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml#L2680) · `/flowKnockoutRetirementNetUnrealizedAppreciation` [tax-scope]. [form1099Rs.xml:3073](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml#L3073)
- `/flowKnockoutRetirementPublicSafetyOfficer` [tax-scope]. [form1099Rs.xml:2815](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml#L2815) · `/flowKnockoutRetirementQualifiedDisasterDistribution` [tax-scope]. [form1099Rs.xml:3237](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml#L3237)
- `/flowKnockoutRetirementQualifiedEarlyDistribution` [tax-scope]. [form1099Rs.xml:3314](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml#L3314) · `/flowKnockoutRetirementTaxableAmountNotDetermined` [tax-scope]. [form1099Rs.xml:958](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml#L958)
- `/flowKnockoutRetirementTaxableAmountNotDeterminedNotCheckedTaxableAmountBlank` [tax-scope]. [form1099Rs.xml:1016](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml#L1016) · `/flowKnockoutRetirementTotalDistribution` [tax-scope]. [form1099Rs.xml:1216](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml#L1216)
- `/flowKnockoutStatutoryEmployee` [tax-scope]. [formW2s.xml:456](../../direct-file/backend/src/main/resources/tax/formW2s.xml#L456) · `/flowKnockoutThirdPartySickPay` [tax-scope]. [formW2s.xml:475](../../direct-file/backend/src/main/resources/tax/formW2s.xml#L475)
- `/flowKnockoutUnsupportedState` [tax-scope]. [filers.xml:4474](../../direct-file/backend/src/main/resources/tax/filers.xml#L4474) · `/form1099Miscs/secondaryFilerUsedWithoutMFJ` [ui]. [form1099Misc.xml:293](../../direct-file/backend/src/main/resources/tax/form1099Misc.xml#L293)
- `/form1099Rs/*/causesBox15Knockout` [tax-scope]. [form1099Rs.xml:2530](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml#L2530) · `/form1099Rs/*/causesDeathBenefitPaymentKO` [tax-scope]. [form1099Rs.xml:3348](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml#L3348)
- `/form1099Rs/*/causesPreTaxToPostTaxRolloverKO` [tax-scope]. [form1099Rs.xml:615](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml#L615) · `/form1099Rs/*/causesPSOPremiumsKnockout` [tax-scope]. [form1099Rs.xml:2786](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml#L2786)
- `/form1099Rs/*/causesQualifiedEarlyDistributionKO` [tax-scope]. [form1099Rs.xml:3283](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml#L3283) · `/form1099Rs/*/causesRetirementAmountAllocableToIRRKO` [tax-scope]. [form1099Rs.xml:2217](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml#L2217)
- `/form1099Rs/*/causesRetirementBox8PercentageKO` [tax-scope]. [form1099Rs.xml:2003](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml#L2003) · `/form1099Rs/*/causesRetirementBox8ValueKO` [tax-scope]. [form1099Rs.xml:1926](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml#L1926)
- `/form1099Rs/*/causesRetirementBox9aPercentageKO` [tax-scope]. [form1099Rs.xml:2092](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml#L2092) · `/form1099Rs/*/causesRetirementCapitalGainKO` [tax-scope]. [form1099Rs.xml:1094](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml#L1094)
- `/form1099Rs/*/causesRetirementNetUnrealizedAppreciation` [tax-scope]. [form1099Rs.xml:3093](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml#L3093) · `/form1099Rs/*/causesRetirementTaxableAmountNotDeterminedNotCheckedTaxableAmountBlankKO` [tax-scope]. [form1099Rs.xml:978](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml#L978)
- `/form1099Rs/*/causesRetirementTotalDistributionKO` [tax-scope]. [form1099Rs.xml:1187](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml#L1187) · `/form1099Rs/*/causesRolloverKO` [tax-scope]. [form1099Rs.xml:531](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml#L531)
- `/form1099Rs/secondaryFilerUsedWithoutMFJ` [ui]. [form1099Rs.xml:109](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml#L109) · `/hasEmployerSponsoredPlan` [tax-scope]. [ptc.xml:1818](../../direct-file/backend/src/main/resources/tax/ptc.xml#L1818)
- `/hasHsaDistributionsWithoutActivity` [ui]. [hsa.xml:1470](../../direct-file/backend/src/main/resources/tax/hsa.xml#L1470) · `/hasImmigrationStatusNotEligibleForMarketplace` [tax-scope]. [ptc.xml:711](../../direct-file/backend/src/main/resources/tax/ptc.xml#L711)
- `/hasMoreTaxThanDistributionsOn1099Rs` [ui]. [form1099Rs.xml:2385](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml#L2385) · `/hsaDistributions/*/causesEarningsOnExcessContributionsKO` [tax-scope]. [hsa.xml:1036](../../direct-file/backend/src/main/resources/tax/hsa.xml#L1036)
- `/hsaDistributions/*/causesFmvKnockout` [tax-scope]. [hsa.xml:2348](../../direct-file/backend/src/main/resources/tax/hsa.xml#L2348) · `/hsaDistributions/*/causesUnqualifiedDistributionsKnockout` [tax-scope]. [hsa.xml:2293](../../direct-file/backend/src/main/resources/tax/hsa.xml#L2293)
- `/hsaDistributions/secondaryFilerUsedWithoutMFJ` [ui]. [hsa.xml:1489](../../direct-file/backend/src/main/resources/tax/hsa.xml#L1489) · `/incomeSourcesSupported` (fires when false) [tax-scope]. [income.xml:5](../../direct-file/backend/src/main/resources/tax/income.xml#L5)
- `/knockoutCdccWorksheetA` [tax-scope]. [cdcc.xml:2555](../../direct-file/backend/src/main/resources/tax/cdcc.xml#L2555) · `/knockoutDisabilityAndAnotherCode` [tax-scope]. [form1099Rs.xml:1484](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml#L1484)
- `/knockoutForForm1099RBox8Percentage` [tax-scope]. [form1099Rs.xml:2053](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml#L2053) · `/knockoutForForm1099RBox8Value` [tax-scope]. [form1099Rs.xml:1964](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml#L1964)
- `/knockoutForForm1099RBox9aPercentage` [tax-scope]. [form1099Rs.xml:2140](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml#L2140) · `/knockoutFormW2s` [ui]. [imported.xml:524](../../direct-file/backend/src/main/resources/tax/imported.xml#L524)
- `/knockoutIndirectRollover` [tax-scope]. [form1099Rs.xml:1520](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml#L1520) · `/knockoutIraSepSimple` [tax-scope]. [form1099Rs.xml:1464](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml#L1464)
- `/knockoutSubjectToCommunityPropertyLaws` [tax-scope]. [filers.xml:4381](../../direct-file/backend/src/main/resources/tax/filers.xml#L4381) · `/knockoutTaxableAmountNotDetermined` [tax-scope]. [form1099Rs.xml:1538](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml#L1538)
- `/knockoutTaxablePensionRollover` [tax-scope]. [form1099Rs.xml:1502](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml#L1502) · `/madeIraContributions` [tax-scope]. [income.xml:163](../../direct-file/backend/src/main/resources/tax/income.xml#L163)
- `/notDigitalAssets` (fires when false) [tax-scope]. [income.xml:35](../../direct-file/backend/src/main/resources/tax/income.xml#L35) · `/primaryFilerResidencyKnockout` [tax-scope]. [filers.xml:1869](../../direct-file/backend/src/main/resources/tax/filers.xml#L1869)
- `/selfReportedHasMultiple1095As` [tax-scope]. [ptc.xml:578](../../direct-file/backend/src/main/resources/tax/ptc.xml#L578) · `/spouseItemizesKnockout` [tax-scope]. [filers.xml:3355](../../direct-file/backend/src/main/resources/tax/filers.xml#L3355)
- `/tpNeedsToAdd1095A` [ui]. [ptc.xml:1027](../../direct-file/backend/src/main/resources/tax/ptc.xml#L1027) · `/tpNeedsToDelete1095A` [ui]. [ptc.xml:1042](../../direct-file/backend/src/main/resources/tax/ptc.xml#L1042)
- `/wantsToUseAltCalculations` [tax-scope]. [ptc.xml:9727](../../direct-file/backend/src/main/resources/tax/ptc.xml#L9727)

### Clear (102)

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
- `/secondaryFiler1099RsReportedOnSaversCredit`. [form1099Rs.xml:910](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml#L910) · `/formW2s/*/belongsToSecondaryFiler`. [formW2s.xml:6305](../../direct-file/backend/src/main/resources/tax/formW2s.xml#L6305)
- `/secondaryFilerWages`. [formW2s.xml:6523](../../direct-file/backend/src/main/resources/tax/formW2s.xml#L6523) · `/secondaryFilerHasW2WagesGreaterThan0`. [formW2s.xml:6534](../../direct-file/backend/src/main/resources/tax/formW2s.xml#L6534)
- `/secondaryFilerTotalHsaContributionsFromW2s`. [formW2s.xml:6550](../../direct-file/backend/src/main/resources/tax/formW2s.xml#L6550) · `/hasSecondaryFilerHsaContributionsFromW2s`. [formW2s.xml:6560](../../direct-file/backend/src/main/resources/tax/formW2s.xml#L6560)
- `/secondaryFilerW2s`. [formW2s.xml:6666](../../direct-file/backend/src/main/resources/tax/formW2s.xml#L6666) · `/MFJSpouseCombatPay`. [formW2s.xml:6763](../../direct-file/backend/src/main/resources/tax/formW2s.xml#L6763)
- `/flowSecondaryFilerHasNoHsaContributionsOnW2andMFJ`. [hsa.xml:67](../../direct-file/backend/src/main/resources/tax/hsa.xml#L67) · `/filers/*/mayHaveHsaContributionsNotConsideringKos`. [hsa.xml:589](../../direct-file/backend/src/main/resources/tax/hsa.xml#L589)
- `/secondaryFilerHadNonW2HsaActivity`. [hsa.xml:860](../../direct-file/backend/src/main/resources/tax/hsa.xml#L860) · `/someFilerHasSomeHsaActivityNotConsideringKos`. [hsa.xml:876](../../direct-file/backend/src/main/resources/tax/hsa.xml#L876)
- `/filers/*/hsaContributionsW2sTotal`. [hsa.xml:1642](../../direct-file/backend/src/main/resources/tax/hsa.xml#L1642) · `/hsaTotalDeductibleAmount`. [hsa.xml:1857](../../direct-file/backend/src/main/resources/tax/hsa.xml#L1857)
- `/hsaSecondaryFilerAllocatedContributionLimit`. [hsa.xml:2801](../../direct-file/backend/src/main/resources/tax/hsa.xml#L2801) · `/hsaMarriedFilersHaveFamilyCoverage`. [hsa.xml:2914](../../direct-file/backend/src/main/resources/tax/hsa.xml#L2914)
- `/secondaryFilerUnreportedHouseholdWages`. [income.xml:206](../../direct-file/backend/src/main/resources/tax/income.xml#L206) · `/secondaryFilerUnreportedTipIncome`. [income.xml:246](../../direct-file/backend/src/main/resources/tax/income.xml#L246)
- `/secondaryFilerMedicareWaiverPayments`. [income.xml:286](../../direct-file/backend/src/main/resources/tax/income.xml#L286) · `/secondaryFilerEmployerProvidedAdoptionBenefits`. [income.xml:335](../../direct-file/backend/src/main/resources/tax/income.xml#L335)
- `/secondaryFilerWagesFrom8919`. [income.xml:367](../../direct-file/backend/src/main/resources/tax/income.xml#L367) · `/secondaryFilerOtherEarnedIncome`. [income.xml:402](../../direct-file/backend/src/main/resources/tax/income.xml#L402)
- `/secondaryFilerEmployerIncomeSubtotalBase`. [income.xml:447](../../direct-file/backend/src/main/resources/tax/income.xml#L447) · `/employerIncomeSubtotal`. [income.xml:467](../../direct-file/backend/src/main/resources/tax/income.xml#L467)
- `/cdccSecondaryEarnedIncomeWithCombatPayForCredits`. [income.xml:1283](../../direct-file/backend/src/main/resources/tax/income.xml#L1283) · `/cdccEarnedIncomeSecondaryFilerPartIII`. [income.xml:1683](../../direct-file/backend/src/main/resources/tax/income.xml#L1683)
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

- `/scheduleDLine4` = `0`. [capitalGains.xml:801](../../direct-file/backend/src/main/resources/tax/capitalGains.xml#L801) · `/scheduleDLine5` = `0`. [capitalGains.xml:808](../../direct-file/backend/src/main/resources/tax/capitalGains.xml#L808)
- `/scheduleDLine1a` = `0`. [capitalGains.xml:815](../../direct-file/backend/src/main/resources/tax/capitalGains.xml#L815) · `/scheduleDLine8a` = `0`. [capitalGains.xml:853](../../direct-file/backend/src/main/resources/tax/capitalGains.xml#L853)
- `/scheduleDLine11` = `0`. [capitalGains.xml:860](../../direct-file/backend/src/main/resources/tax/capitalGains.xml#L860) · `/scheduleDLine12` = `0`. [capitalGains.xml:867](../../direct-file/backend/src/main/resources/tax/capitalGains.xml#L867)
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
- `/form1099Miscs/*/isAlaskaPfd` = `true`. [form1099Misc.xml:119](../../direct-file/backend/src/main/resources/tax/form1099Misc.xml#L119) · `/form5329Line6` = `0`. [form1099Q.xml:147](../../direct-file/backend/src/main/resources/tax/form1099Q.xml#L147)
- `/form8995Line7` = `0`. [form8995.xml:18](../../direct-file/backend/src/main/resources/tax/form8995.xml#L18) · `/maxMFSMedicareWages` = `125000`. [formW2s.xml:296](../../direct-file/backend/src/main/resources/tax/formW2s.xml#L296)
- `/maxMFJMedicareWages` = `250000`. [formW2s.xml:304](../../direct-file/backend/src/main/resources/tax/formW2s.xml#L304) · `/maxNonMFSorMFJMedicareWages` = `200000`. [formW2s.xml:312](../../direct-file/backend/src/main/resources/tax/formW2s.xml#L312)
- `/filers/*/hsaFundingDistributionsTotal` = `0`. [hsa.xml:619](../../direct-file/backend/src/main/resources/tax/hsa.xml#L619) · `/filers/*/hadCoverageDisqualifyingHsaContributions` = `false`. [hsa.xml:1155](../../direct-file/backend/src/main/resources/tax/hsa.xml#L1155)
- `/primaryFilerUnreportedHouseholdWages` = `0`. [income.xml:194](../../direct-file/backend/src/main/resources/tax/income.xml#L194) · `/secondaryFilerUnreportedHouseholdWages` = `0`. [income.xml:206](../../direct-file/backend/src/main/resources/tax/income.xml#L206)
- `/primaryFilerUnreportedTipIncome` = `0`. [income.xml:234](../../direct-file/backend/src/main/resources/tax/income.xml#L234) · `/secondaryFilerUnreportedTipIncome` = `0`. [income.xml:246](../../direct-file/backend/src/main/resources/tax/income.xml#L246)
- `/primaryFilerMedicareWaiverPayments` = `0`. [income.xml:274](../../direct-file/backend/src/main/resources/tax/income.xml#L274) · `/secondaryFilerMedicareWaiverPayments` = `0`. [income.xml:286](../../direct-file/backend/src/main/resources/tax/income.xml#L286)
- `/primaryFilerEmployerProvidedAdoptionBenefits` = `0`. [income.xml:325](../../direct-file/backend/src/main/resources/tax/income.xml#L325) · `/secondaryFilerEmployerProvidedAdoptionBenefits` = `0`. [income.xml:335](../../direct-file/backend/src/main/resources/tax/income.xml#L335)
- `/primaryFilerWagesFrom8919` = `0`. [income.xml:357](../../direct-file/backend/src/main/resources/tax/income.xml#L357) · `/secondaryFilerWagesFrom8919` = `0`. [income.xml:367](../../direct-file/backend/src/main/resources/tax/income.xml#L367)
- `/taxableIraDistributions` = `0`. [income.xml:551](../../direct-file/backend/src/main/resources/tax/income.xml#L551) · `/maximumTaxableInterestIncomeBeforeScheduleB` = `1500`. [interest.xml:106](../../direct-file/backend/src/main/resources/tax/interest.xml#L106)
- `/ptcRepaymentLimitationLessThan200PercentFplSingle` = `375`. [ptc.xml:9359](../../direct-file/backend/src/main/resources/tax/ptc.xml#L9359) · `/ptcRepaymentLimitationLessThan200PercentFplOther` = `750`. [ptc.xml:9368](../../direct-file/backend/src/main/resources/tax/ptc.xml#L9368)
- `/ptcRepaymentLimitationLessThan300PercentFplSingle` = `950`. [ptc.xml:9377](../../direct-file/backend/src/main/resources/tax/ptc.xml#L9377) · `/ptcRepaymentLimitationLessThan300PercentFplOther` = `1900`. [ptc.xml:9386](../../direct-file/backend/src/main/resources/tax/ptc.xml#L9386)
- `/ptcRepaymentLimitationLessThan400PercentFplSingle` = `1575`. [ptc.xml:9395](../../direct-file/backend/src/main/resources/tax/ptc.xml#L9395) · `/ptcRepaymentLimitationLessThan400PercentFplOther` = `3150`. [ptc.xml:9404](../../direct-file/backend/src/main/resources/tax/ptc.xml#L9404)
- `/maxIncomeLimitForMFJ` = `76500`. [saversCredits.xml:4](../../direct-file/backend/src/main/resources/tax/saversCredits.xml#L4) · `/maxIncomeLimitForHOH` = `57375`. [saversCredits.xml:15](../../direct-file/backend/src/main/resources/tax/saversCredits.xml#L15)
- `/maxIncomeLimitForOther` = `38250`. [saversCredits.xml:26](../../direct-file/backend/src/main/resources/tax/saversCredits.xml#L26) · `/unfilteredPrimaryFilerIraAndAbleContributions` = `0`. [saversCredits.xml:501](../../direct-file/backend/src/main/resources/tax/saversCredits.xml#L501)
- `/unfilteredSecondaryFilerIraAndAbleContributions` = `0`. [saversCredits.xml:534](../../direct-file/backend/src/main/resources/tax/saversCredits.xml#L534) · `/saversMaxCreditLimit` = `2000`. [saversCredits.xml:932](../../direct-file/backend/src/main/resources/tax/saversCredits.xml#L932)
- `/sched3Line3` = `0`. [schedule3.xml:142](../../direct-file/backend/src/main/resources/tax/schedule3.xml#L142) · `/sched3Line5b` = `0`. [schedule3.xml:150](../../direct-file/backend/src/main/resources/tax/schedule3.xml#L150)
- `/sched3Line6f` = `0`. [schedule3.xml:158](../../direct-file/backend/src/main/resources/tax/schedule3.xml#L158) · `/sched3Line6l` = `0`. [schedule3.xml:166](../../direct-file/backend/src/main/resources/tax/schedule3.xml#L166)
- `/sched3Line6m` = `0`. [schedule3.xml:174](../../direct-file/backend/src/main/resources/tax/schedule3.xml#L174) · `/scheduleALine14` = `0`. [scheduleA.xml:1444](../../direct-file/backend/src/main/resources/tax/scheduleA.xml#L1444)
- `/rateGain28Line2` = `0`. [scheduleDTaxWorksheet.xml:13](../../direct-file/backend/src/main/resources/tax/scheduleDTaxWorksheet.xml#L13) · `/rateGain28Line3` = `0`. [scheduleDTaxWorksheet.xml:20](../../direct-file/backend/src/main/resources/tax/scheduleDTaxWorksheet.xml#L20)
- `/unrecaptured1250Line7` = `0`. [scheduleDTaxWorksheet.xml:129](../../direct-file/backend/src/main/resources/tax/scheduleDTaxWorksheet.xml#L129) · `/unrecaptured1250Line8` = `0`. [scheduleDTaxWorksheet.xml:136](../../direct-file/backend/src/main/resources/tax/scheduleDTaxWorksheet.xml#L136)
- `/unrecaptured1250Line10` = `0`. [scheduleDTaxWorksheet.xml:160](../../direct-file/backend/src/main/resources/tax/scheduleDTaxWorksheet.xml#L160) · `/unrecaptured1250Line12` = `0`. [scheduleDTaxWorksheet.xml:174](../../direct-file/backend/src/main/resources/tax/scheduleDTaxWorksheet.xml#L174)
- `/sdtwLine3` = `0`. [scheduleDTaxWorksheet.xml:383](../../direct-file/backend/src/main/resources/tax/scheduleDTaxWorksheet.xml#L383) · `/sdtwLine4` = `0`. [scheduleDTaxWorksheet.xml:390](../../direct-file/backend/src/main/resources/tax/scheduleDTaxWorksheet.xml#L390)
- `/socialSecurityReports/*/formType` = `SSA-1099`. [socialSecurity.xml:380](../../direct-file/backend/src/main/resources/tax/socialSecurity.xml#L380) · `/maxIncomeForNonMFJStudentLoanInterestDeduction` = `95000`. [studentLoanAdjustment.xml:125](../../direct-file/backend/src/main/resources/tax/studentLoanAdjustment.xml#L125)
- `/maxIncomeForMFJStudentLoanInterestDeduction` = `195000`. [studentLoanAdjustment.xml:135](../../direct-file/backend/src/main/resources/tax/studentLoanAdjustment.xml#L135) · `/maxStudentLoadDeduction` = `2500`. [studentLoanAdjustment.xml:186](../../direct-file/backend/src/main/resources/tax/studentLoanAdjustment.xml#L186)
- `/studentLoanPhaseOutStart` = `80000`. [studentLoanAdjustment.xml:258](../../direct-file/backend/src/main/resources/tax/studentLoanAdjustment.xml#L258) · `/studentLoanPhaseOutStartMfj` = `165000`. [studentLoanAdjustment.xml:271](../../direct-file/backend/src/main/resources/tax/studentLoanAdjustment.xml#L271)
- `/studentLoanPhaseOutComplete` = `95000`. [studentLoanAdjustment.xml:284](../../direct-file/backend/src/main/resources/tax/studentLoanAdjustment.xml#L284) · `/studentLoanPhaseOutCompleteMfj` = `195000`. [studentLoanAdjustment.xml:297](../../direct-file/backend/src/main/resources/tax/studentLoanAdjustment.xml#L297)

## Dead stubs

No other fact depends on these single-literal formulas. Replacing them alone does not change other graph results.

- `/pdfNone` = `none`. [cdcc.xml:891](../../direct-file/backend/src/main/resources/tax/cdcc.xml#L891) · `/cdccMaxAllowedCreditWithOneQP` = `1050`. [cdcc.xml:3715](../../direct-file/backend/src/main/resources/tax/cdcc.xml#L3715)
- `/cdccMaxAllowedCreditWithTwoQP` = `2100`. [cdcc.xml:3722](../../direct-file/backend/src/main/resources/tax/cdcc.xml#L3722) · `/cdccMinAllowedPercentageTY2024` = `20`. [cdcc.xml:3729](../../direct-file/backend/src/main/resources/tax/cdcc.xml#L3729)
- `/cdccMaxAllowedPercentageTY2024` = `35`. [cdcc.xml:3736](../../direct-file/backend/src/main/resources/tax/cdcc.xml#L3736) · `/irsPhoneNumber` = `800-829-1040`. [constants.xml:157](../../direct-file/backend/src/main/resources/tax/constants.xml#L157)
- `/signaturePinEnteredByCode` = `Taxpayer`. [constants.xml:775](../../direct-file/backend/src/main/resources/tax/constants.xml#L775) · `/apfForm1099MiscPayer` = `State of Alaska`. [constants.xml:836](../../direct-file/backend/src/main/resources/tax/constants.xml#L836)
- `/grossIncomeLimit` = `5050`. [familyAndHousehold.xml:2664](../../direct-file/backend/src/main/resources/tax/familyAndHousehold.xml#L2664) · `/MFSFilingThresholdAmount` = `5`. [filers.xml:3865](../../direct-file/backend/src/main/resources/tax/filers.xml#L3865)
- `/flowTrue` = `true`. [flow.xml:307](../../direct-file/backend/src/main/resources/tax/flow.xml#L307) · `/flowFalse` = `false`. [flow.xml:315](../../direct-file/backend/src/main/resources/tax/flow.xml#L315)
- `/isBeforeFederalTaxDeadline` = `true`. [flow.xml:765](../../direct-file/backend/src/main/resources/tax/flow.xml#L765) · `/w2MinAmount` = `600`. [formW2s.xml:288](../../direct-file/backend/src/main/resources/tax/formW2s.xml#L288)
- `/iraDistributions` = `0`. [income.xml:542](../../direct-file/backend/src/main/resources/tax/income.xml#L542) · `/minimumInterestIncome` = `10`. [interest.xml:98](../../direct-file/backend/src/main/resources/tax/interest.xml#L98)
- `/1095As/*/slcspPremiumPlaceholderJan` = `0`. [ptc.xml:5498](../../direct-file/backend/src/main/resources/tax/ptc.xml#L5498) · `/1095As/*/slcspPremiumPlaceholderFeb` = `0`. [ptc.xml:5505](../../direct-file/backend/src/main/resources/tax/ptc.xml#L5505)
- `/1095As/*/slcspPremiumPlaceholderMar` = `0`. [ptc.xml:5512](../../direct-file/backend/src/main/resources/tax/ptc.xml#L5512) · `/1095As/*/slcspPremiumPlaceholderApr` = `0`. [ptc.xml:5519](../../direct-file/backend/src/main/resources/tax/ptc.xml#L5519)
- `/1095As/*/slcspPremiumPlaceholderMay` = `0`. [ptc.xml:5526](../../direct-file/backend/src/main/resources/tax/ptc.xml#L5526) · `/1095As/*/slcspPremiumPlaceholderJun` = `0`. [ptc.xml:5533](../../direct-file/backend/src/main/resources/tax/ptc.xml#L5533)
- `/1095As/*/slcspPremiumPlaceholderJul` = `0`. [ptc.xml:5540](../../direct-file/backend/src/main/resources/tax/ptc.xml#L5540) · `/1095As/*/slcspPremiumPlaceholderAug` = `0`. [ptc.xml:5547](../../direct-file/backend/src/main/resources/tax/ptc.xml#L5547)
- `/1095As/*/slcspPremiumPlaceholderSep` = `0`. [ptc.xml:5554](../../direct-file/backend/src/main/resources/tax/ptc.xml#L5554) · `/1095As/*/slcspPremiumPlaceholderOct` = `0`. [ptc.xml:5561](../../direct-file/backend/src/main/resources/tax/ptc.xml#L5561)
- `/1095As/*/slcspPremiumPlaceholderNov` = `0`. [ptc.xml:5568](../../direct-file/backend/src/main/resources/tax/ptc.xml#L5568) · `/1095As/*/slcspPremiumPlaceholderDec` = `0`. [ptc.xml:5575](../../direct-file/backend/src/main/resources/tax/ptc.xml#L5575)
- `/saversMaxCreditAmountNotMFJ` = `1000`. [saversCredits.xml:925](../../direct-file/backend/src/main/resources/tax/saversCredits.xml#L925) · `/maximumSocialSecurityBenefitsRepaidSupported` = `3000`. [socialSecurity.xml:199](../../direct-file/backend/src/main/resources/tax/socialSecurity.xml#L199)
- `/socialSecurityLumpSum` = `false`. [socialSecurity.xml:892](../../direct-file/backend/src/main/resources/tax/socialSecurity.xml#L892) · `/form8814Included` = `false`. [taxCalculations.xml:351](../../direct-file/backend/src/main/resources/tax/taxCalculations.xml#L351)
- `/form4972Included` = `false`. [taxCalculations.xml:359](../../direct-file/backend/src/main/resources/tax/taxCalculations.xml#L359) · `/formOtherIncluded` = `false`. [taxCalculations.xml:367](../../direct-file/backend/src/main/resources/tax/taxCalculations.xml#L367)
- `/otherFormName` = `""`. [taxCalculations.xml:375](../../direct-file/backend/src/main/resources/tax/taxCalculations.xml#L375) · `/form8888Attached` = `false`. [taxCalculations.xml:3925](../../direct-file/backend/src/main/resources/tax/taxCalculations.xml#L3925)
- `/appliedToNextYearEstimated` = `0`. [taxCalculations.xml:3933](../../direct-file/backend/src/main/resources/tax/taxCalculations.xml#L3933) · `/minimumUnemploymentCompensation` = `10`. [unemployment.xml:833](../../direct-file/backend/src/main/resources/tax/unemployment.xml#L833)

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

### [form1099Q.xml](../../direct-file/backend/src/main/resources/tax/form1099Q.xml)

- `/qualifiedEducationExpenses`, `/form1099QNonqualifiedGross`

### [form1099Rs.xml](../../direct-file/backend/src/main/resources/tax/form1099Rs.xml)

- `/form1099Rs`, `/primaryFiler1099Rs`, `/secondaryFiler1099Rs`, `/primaryFiler1099RsReportedOnSaversCredit`
- `/secondaryFiler1099RsReportedOnSaversCredit`, `/form1099RsWithTaxFreePensionRollover`, `/form1099RsWithPartlyTaxablePension`, `/form1099RsWithFullyTaxablePension`

### [form8960.xml](../../direct-file/backend/src/main/resources/tax/form8960.xml)

- `/form8960Line9bOverride`

### [formW2s.xml](../../direct-file/backend/src/main/resources/tax/formW2s.xml)

- `/formW2s/*/writableDependentCareBenefits` (1/1 items), `/formW2s/*/457bIsGovernmentalPlan` (1/1 items), `/formW2s/*/401kDeferrals` (1/1 items), `/formW2s/*/401kDeferralsRounded` (1/1 items)
- `/formW2s/*/403bDeferrals` (1/1 items), `/formW2s/*/403bDeferralsRounded` (1/1 items), `/formW2s/*/sarsepDeferrals` (1/1 items), `/formW2s/*/sarsepDeferralsRounded` (1/1 items)
- `/formW2s/*/457bDeferrals` (1/1 items), `/formW2s/*/457bDeferralsRounded` (1/1 items), `/formW2s/*/501c18Deferrals` (1/1 items), `/formW2s/*/501c18DeferralsRounded` (1/1 items)
- `/formW2s/*/writableCombatPay` (1/1 items), `/formW2s/*/simpleContributions` (1/1 items), `/formW2s/*/simpleContributionsRounded` (1/1 items), `/formW2s/*/employerHsaContributions` (1/1 items)
- `/formW2s/*/roth401kContributions` (1/1 items), `/formW2s/*/roth401kContributionsRounded` (1/1 items), `/formW2s/*/roth403bContributions` (1/1 items), `/formW2s/*/roth403bContributionsRounded` (1/1 items)
- `/formW2s/*/roth457bContributions` (1/1 items), `/formW2s/*/roth457bContributionsRounded` (1/1 items), `/formW2s/*/writableStateWithholding` (1/1 items)

### [hsa.xml](../../direct-file/backend/src/main/resources/tax/hsa.xml)

- `/filers/*/writablePrimaryFilerHasMadeContributionsToHsa` (2/2 items), `/filers/*/primaryFilerMayHaveOnlyNonW2Contributions` (1/2 items), `/filers/*/primaryFilerHasNonW2ContributionsInTy` (1/2 items), `/filers/*/writableSecondaryFilerHasMadeContributionsToHsa` (2/2 items)
- `/filers/*/primaryFilerHasMadeContributionsToHsa` (1/2 items), `/filers/*/flowSkipToHsaTestingPeriodContributionCheck` (1/2 items), `/hasHsaMedicalSavingsAccountType`, `/hasHsaMedicalSavingsAccountTypeDerived`
- `/writableHasHsaExcessContributionsPreviousYear`, `/hasHsaExcessContributionsPreviousYear`, `/skipToHsaExcessContributions`, `/writableHasHsaWithdrawnExcessContributionsYesNo`
- `/hasHsaWithdrawnExcessContributionsYesNo`, `/flowKnockoutHsaExcessContributions`, `/flowKnockoutHsaMedicalSavingsAccountType`, `/filers/*/hasMadeContributionsToHsa` (1/2 items)
- `/filers/*/mayHaveHsaContributions` (1/2 items), `/filers/*/mayHaveHsaContributionsNotConsideringKos` (1/2 items), `/filersWithHsa`, `/filersWithHsaContributions`
- `/bothFilersHaveHsa`, `/someFilerHadNonW2HsaActivity`, `/someFilerHadNonEmployerHsaActivity`, `/flowShowHsaPrimaryYesNo`
- `/writablePrimaryFilerHadNonW2HsaActivity`, `/primaryFilerHadNonW2HsaActivity`, `/writableSecondaryFilerHadNonW2HsaActivity`, `/secondaryFilerHadNonW2HsaActivity`
- `/someFilerHasSomeHsaActivityNotConsideringKos`, `/filers/*/hsaHdhpCoverageStatus` (2/2 items), `/filers/*/hsaEligibleMonths` (2/2 items), `/filers/*/hsaHdhpCoverageStatusDerived` (2/2 items)
- `/filers/*/isEligibleForHsaContributionLimit` (2/2 items), `/filers/*/flowShouldAskForHsaHdhpCoverageType` (2/2 items), `/filers/*/hsaTotalContributionLimit` (2/2 items), `/filers/*/hsaContributionLimitLessLine11` (2/2 items)
- `/filers/*/hsaTotalDeductibleAmount` (2/2 items), `/hsaTotalDeductibleAmount`, `/filers/*/additionToHsaContributionLimit` (2/2 items), `/filers/*/hasSelfOnlyHdhp` (2/2 items)
- `/filers/*/hasFamilyHdhp` (2/2 items), `/filers/*/isCoveredByFamilyHdhp` (2/2 items), `/filers/*/isCoveredBySelfOnlyHdhp` (2/2 items), `/filers/*/hsaBaseContributionLimit` (2/2 items)
- `/filers/*/hsaAnnualContributionLimit` (2/2 items), `/filers/*/hsaInitialContributionLimit` (2/2 items), `/filers/*/hasHdhpCoverageAllYear` (2/2 items), `/hsaPrimaryFilerContributionTotalLessAddition`
- `/hsaPrimaryFilerAllocatedContributionLimit`, `/hsaSecondaryFilerAllocatedContributionLimit`, `/filers/*/hsaAllocatedContributionLimit` (2/2 items), `/filers/*/hsaContributionLimitLessAddition` (2/2 items)
- `/filers/*/hsaContributionLimitLessMsaContributions` (2/2 items), `/filers/*/enrolledInMedicare` (2/2 items), `/filers/*/enrolledInMedicareDerived` (2/2 items), `/filers/*/flowEnrolledInMedicarePartOfYear` (2/2 items)
- `/filers/*/flowNotEnrolledInHdhp` (2/2 items), `/filers/*/flowEnrolledInMedicareAllYear` (2/2 items), `/filers/*/typeOfHdhp` (2/2 items), `/filers/*/typeOfHdhpDerived` (2/2 items)
- `/filers/*/writableHsaNonemployerContributionsTaxYear` (2/2 items), `/filers/*/writableHsaNonemployerContributionsTaxYearPlusOne` (2/2 items)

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

### [scheduleA.xml](../../direct-file/backend/src/main/resources/tax/scheduleA.xml)

- `/electToItemize`, `/priorYearStateBalancePaid`, `/realEstateTaxes`, `/personalPropertyTaxes`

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
- `/form5329Line8`. [form1099Q.xml:164](../../direct-file/backend/src/main/resources/tax/form1099Q.xml#L164)
- `/form6251Line5`. [form6251.xml:184](../../direct-file/backend/src/main/resources/tax/form6251.xml#L184)
- `/form6251Line18`. [form6251.xml:483](../../direct-file/backend/src/main/resources/tax/form6251.xml#L483)
- `/form6251Line31`. [form6251.xml:737](../../direct-file/backend/src/main/resources/tax/form6251.xml#L737)
- `/form6251Line34`. [form6251.xml:771](../../direct-file/backend/src/main/resources/tax/form6251.xml#L771)
- `/form6251Line37`. [form6251.xml:806](../../direct-file/backend/src/main/resources/tax/form6251.xml#L806)
- `/form6251Line39`. [form6251.xml:828](../../direct-file/backend/src/main/resources/tax/form6251.xml#L828)
- `/form8995Line9`. [form8995.xml:36](../../direct-file/backend/src/main/resources/tax/form8995.xml#L36)
- `/form8995Line14`. [form8995.xml:76](../../direct-file/backend/src/main/resources/tax/form8995.xml#L76)
- `/itemizedQbiDeduction`. [form8995.xml:115](../../direct-file/backend/src/main/resources/tax/form8995.xml#L115)
- `/householdIncomeAsPercent`. [ptc.xml:1392](../../direct-file/backend/src/main/resources/tax/ptc.xml#L1392)
- `/applicableFigure`. [ptc.xml:1476](../../direct-file/backend/src/main/resources/tax/ptc.xml#L1476)
- `/ptcAnnualContributionAmount`. [ptc.xml:1671](../../direct-file/backend/src/main/resources/tax/ptc.xml#L1671)
- `/qdcgLine18`. [qdcgWorksheet.xml:285](../../direct-file/backend/src/main/resources/tax/qdcgWorksheet.xml#L285)
- `/qdcgLine21`. [qdcgWorksheet.xml:319](../../direct-file/backend/src/main/resources/tax/qdcgWorksheet.xml#L319)
- `/ratioedCombinedCreditLimit`. [saversCredits.xml:1022](../../direct-file/backend/src/main/resources/tax/saversCredits.xml#L1022)
- `/foreignTaxCreditRequiresForm1116`. [schedule3.xml:65](../../direct-file/backend/src/main/resources/tax/schedule3.xml#L65)
- `/scheduleASaltCapReduction`. [scheduleA.xml:281](../../direct-file/backend/src/main/resources/tax/scheduleA.xml#L281)
- `/charityWorksheet2Line12`. [scheduleA.xml:1051](../../direct-file/backend/src/main/resources/tax/scheduleA.xml#L1051)
- `/charityWorksheet2Line15`. [scheduleA.xml:1111](../../direct-file/backend/src/main/resources/tax/scheduleA.xml#L1111)
- `/charityWorksheet2Line29`. [scheduleA.xml:1222](../../direct-file/backend/src/main/resources/tax/scheduleA.xml#L1222)
- `/sdtwLine31`. [scheduleDTaxWorksheet.xml:881](../../direct-file/backend/src/main/resources/tax/scheduleDTaxWorksheet.xml#L881)
- `/sdtwLine34`. [scheduleDTaxWorksheet.xml:966](../../direct-file/backend/src/main/resources/tax/scheduleDTaxWorksheet.xml#L966)
- `/sdtwLine40`. [scheduleDTaxWorksheet.xml:1139](../../direct-file/backend/src/main/resources/tax/scheduleDTaxWorksheet.xml#L1139)
- `/sdtwLine43`. [scheduleDTaxWorksheet.xml:1227](../../direct-file/backend/src/main/resources/tax/scheduleDTaxWorksheet.xml#L1227)
- `/roundedTaxableIncome`. [taxCalculations.xml:383](../../direct-file/backend/src/main/resources/tax/taxCalculations.xml#L383)
- `/roundedQdcgLine5`. [taxCalculations.xml:525](../../direct-file/backend/src/main/resources/tax/taxCalculations.xml#L525)
- `/ordinaryRateScheduleOnTaxableIncome`. [taxCalculations.xml:667](../../direct-file/backend/src/main/resources/tax/taxCalculations.xml#L667)
- `/ordinaryRateScheduleOnQdcgLine5`. [taxCalculations.xml:1537](../../direct-file/backend/src/main/resources/tax/taxCalculations.xml#L1537)
- `/roundedSdtwLine21`. [taxCalculations.xml:2475](../../direct-file/backend/src/main/resources/tax/taxCalculations.xml#L2475)
- `/ordinaryRateScheduleOnSdtwLine21`. [taxCalculations.xml:2614](../../direct-file/backend/src/main/resources/tax/taxCalculations.xml#L2614)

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
- `/formW2s/*/causesAllocatedTipsKO` (out of scope). [formW2s.xml:1573](../../direct-file/backend/src/main/resources/tax/formW2s.xml#L1573)
- `/formW2s/*/causesDependentCareBenefitsKO` (out of scope). [formW2s.xml:1606](../../direct-file/backend/src/main/resources/tax/formW2s.xml#L1606)
- `/primaryFilerUnreportedHouseholdWages` (OUT OF SCOPE). [income.xml:194](../../direct-file/backend/src/main/resources/tax/income.xml#L194)
- `/secondaryFilerUnreportedHouseholdWages` (OUT OF SCOPE). [income.xml:206](../../direct-file/backend/src/main/resources/tax/income.xml#L206)
- `/primaryFilerUnreportedTipIncome` (OUT OF SCOPE). [income.xml:234](../../direct-file/backend/src/main/resources/tax/income.xml#L234)
- `/secondaryFilerUnreportedTipIncome` (OUT OF SCOPE). [income.xml:246](../../direct-file/backend/src/main/resources/tax/income.xml#L246)
- `/primaryFilerMedicareWaiverPayments` (OUT OF SCOPE). [income.xml:274](../../direct-file/backend/src/main/resources/tax/income.xml#L274)
- `/secondaryFilerMedicareWaiverPayments` (OUT OF SCOPE). [income.xml:286](../../direct-file/backend/src/main/resources/tax/income.xml#L286)
- `/primaryFilerOtherEarnedIncome` (OUT OF SCOPE). [income.xml:389](../../direct-file/backend/src/main/resources/tax/income.xml#L389)
- `/secondaryFilerOtherEarnedIncome` (OUT OF SCOPE). [income.xml:402](../../direct-file/backend/src/main/resources/tax/income.xml#L402)
- `/iraDistributions` (OUT OF SCOPE). [income.xml:542](../../direct-file/backend/src/main/resources/tax/income.xml#L542)
- `/taxableIraDistributions` (OUT OF SCOPE). [income.xml:551](../../direct-file/backend/src/main/resources/tax/income.xml#L551)
