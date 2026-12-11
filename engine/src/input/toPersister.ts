import { v5 as uuidV5 } from 'uuid';
import type { TaxYear } from '../taxYear.js';
import {
  answerDefaults, charityCategories, dividendBoxFacts, interestBoxFacts, isEligibleCharitableCarryover,
  rolloverDestinations, scheduleATaxInputs,
} from './schema.js';
import type { ReturnInput } from './schema.js';

const namespace = '9ffb5b12-9ef2-49e8-aa21-1ba7aa3f3416';
export const estimatedPaymentsAssumedAnswers = { paidEstimatedTaxesOrFromLastYearUnderDifferentName: false } as const;

export interface PersisterReturn {
  taxYear: TaxYear;
  facts: Record<string, unknown>;
}

export function toPersisterReturn(input: ReturnInput): PersisterReturn {
  return { taxYear: input.taxYear, facts: toPersister(input) };
}

function wrap(type: string, item: unknown) {
  return { $type: `gov.irs.factgraph.persisters.${type}Wrapper`, item };
}

function enumValue(options: string, value: string) {
  return wrap('Enum', { enumOptionsPath: options, value: [value] });
}

function addCollection<T>(
  facts: Record<string, unknown>,
  collection: string,
  items: readonly T[],
  fields: (item: T) => Record<string, unknown>,
): void {
  const ids = items.map((_, index) => uuidV5(`${collection}/${index}`, namespace));
  facts[collection] = wrap('Collection', { items: ids });
  items.forEach((item, index) => {
    for (const [name, value] of Object.entries(fields(item))) {
      facts[`${collection}/#${ids[index]}/${name}`] = value;
    }
  });
}

function addStatements<Box extends string>(
  facts: Record<string, unknown>,
  collection: string,
  statements: readonly ({ payer: string } & Record<Box, number | boolean>)[],
  boxFacts: Record<Box, string>,
  itemFacts: Record<string, unknown> = {},
): void {
  addCollection(facts, collection, statements, (statement) => {
    const fields: Record<string, unknown> = { payer: wrap('String', statement.payer), ...itemFacts };
    for (const box of Object.keys(boxFacts) as Box[]) {
      const value = statement[box];
      fields[boxFacts[box]] = typeof value === 'boolean'
        ? wrap('Boolean', value)
        : wrap('Dollar', value.toFixed(2));
    }
    return fields;
  });
}

export const headlessScopeFacts = {
  // Satisfies the UI gate in /deductionsSectionComplete because the headless engine has no deductions screen.
  '/flowHasSeenDeductions': wrap('Boolean', true),
};

export const hsaAssumedAnswers = {
  priorYearExcess: false,
  priorYearTestingPeriodIncome: false,
  archerMsa: false,
  qualifiedHsaFundingDistribution: false,
  medicare: false,
};

export function toPersister(input: ReturnInput): Record<string, unknown> {
  const answers = { ...answerDefaults, ...input.answers };
  const filerId = uuidV5('/filers/0', namespace);
  const secondaryFilerId = uuidV5('/filers/1', namespace);
  const filer = `/filers/#${filerId}`;
  const tin = input.filer.tin;
  const w2Ids = input.w2s.map((_, index) => uuidV5(`/formW2s/${index}`, namespace));
  const facts: Record<string, unknown> = {
    ...headlessScopeFacts,
    '/filingStatus': wrap('Enum', { enumOptionsPath: '/filingStatusOptions', value: [input.filingStatus] }),
    '/filers': wrap('Collection', { items: [filerId, secondaryFilerId] }),
    [`${filer}/isPrimaryFiler`]: wrap('Boolean', true),
    [`${filer}/dateOfBirth`]: wrap('Day', { date: input.filer.dateOfBirth }),
    [`${filer}/tin`]: wrap('Tin', { area: tin.slice(0, 3), group: tin.slice(3, 5), serial: tin.slice(5) }),
    [`${filer}/canBeClaimed`]: wrap('Boolean', answers.canBeClaimed),
    [`${filer}/isBlind`]: wrap('Boolean', answers.isBlind),
    [`${filer}/isStudent`]: wrap('Boolean', answers.isStudent),
    [`/filers/#${secondaryFilerId}/isPrimaryFiler`]: wrap('Boolean', false),
    '/formW2s': wrap('Collection', { items: w2Ids }),
    '/form1099Gs': wrap('Collection', { items: [] }),
    '/socialSecurityReports': wrap('Collection', { items: [] }),
    '/familyAndHousehold': wrap('Collection', { items: [] }),
    '/hasForeignAccounts': wrap('Boolean', answers.hasForeignAccounts),
    '/isForeignTrustsGrantor': wrap('Boolean', answers.isForeignTrustsGrantor),
    '/hasForeignTrustsTransactions': wrap('Boolean', answers.hasForeignTrustsTransactions),
    '/hadStudentLoanInterestPayments': wrap('Boolean', answers.hadStudentLoanInterestPayments),
    '/hasCdccCarryoverAmountFromPriorTaxYear': wrap('Boolean', answers.hasCdccCarryoverAmountFromPriorTaxYear),
    '/wasK12Educators': wrap('Enum', { enumOptionsPath: '/k12EducatorOptions', value: [answers.wasK12Educators] }),
  };

  input.w2s.forEach((w2, index) => {
    const path = `/formW2s/#${w2Ids[index]}`;
    facts[`${path}/filer`] = wrap('CollectionItem', { id: filerId });
    facts[`${path}/employerName`] = wrap('String', w2.employer);
    facts[`${path}/writableWages`] = wrap('Dollar', w2.wages.toFixed(2));
    facts[`${path}/writableFederalWithholding`] = wrap('Dollar', w2.federalWithholding.toFixed(2));
    facts[`${path}/writableOasdiWages`] = wrap('Dollar', w2.socialSecurityWages.toFixed(2));
    facts[`${path}/writableMedicareWages`] = wrap('Dollar', w2.medicareWages.toFixed(2));
    facts[`${path}/writableMedicareWithholding`] = wrap('Dollar', w2.medicareWithheld.toFixed(2));
    if (w2.box12W !== undefined) {
      facts[`${path}/employerHsaContributions`] = wrap('Dollar', w2.box12W.toFixed(2));
    }
    if (w2.stateWithholding !== undefined) {
      facts[`${path}/writableStateWithholding`] = wrap('Dollar', w2.stateWithholding.toFixed(2));
    }
  });
  if (input.hsa) {
    const { coverage, monthsCovered, coveredOnDecember1, personalContributions, distributions } = input.hsa;
    const usesLastMonthRule = monthsCovered < 12 && coveredOnDecember1 === true;
    const hasFullYearLimit = monthsCovered === 12 || usesLastMonthRule;
    const hadNonW2Activity = personalContributions > 0 || distributions.length > 0;
    facts['/maritalStatus'] = enumValue('/maritalStatusOptions', 'single');
    facts['/someFilerHadNonW2HsaActivity'] = wrap('Boolean', hadNonW2Activity);
    facts['/writablePrimaryFilerHadNonW2HsaActivity'] = wrap('Boolean', hadNonW2Activity);
    facts['/hasHsaMedicalSavingsAccountType'] = wrap('Boolean', hsaAssumedAnswers.archerMsa);
    facts['/writableHasHsaExcessContributionsPreviousYear'] = wrap('Boolean', hsaAssumedAnswers.priorYearExcess);
    facts['/writableHasHsaWithdrawnExcessContributionsYesNo'] = wrap('Boolean', false);
    facts['/someFilersMadeTestingPeriodContribution'] = wrap('Boolean', false);
    facts['/someFilersHaveTestingPeriodAdditionalIncome'] = wrap('Boolean', hsaAssumedAnswers.priorYearTestingPeriodIncome);
    facts['/hsaDistributionsIsDone'] = wrap('Boolean', true);
    facts[`${filer}/writablePrimaryFilerHasMadeContributionsToHsa`] = wrap('Boolean', personalContributions > 0);
    facts[`${filer}/hsaHdhpCoverageStatus`] = enumValue('/hsaHdhpCoverageStatusOptions', hasFullYearLimit ? 'allYear' : 'partOfYear');
    facts[`${filer}/enrolledInMedicare`] = enumValue('/enrolledInMedicareOptions', 'noneOfYear');
    facts[`${filer}/typeOfHdhp`] = enumValue('/typeOfHdhpOptions', coverage);
    facts[`${filer}/hadOtherCoverageIneligibleForHSA`] = enumValue('/hadOtherCoverageIneligibleForHSAOptions', 'noneOfYear');
    facts[`${filer}/hasMadeQualifiedHsaFundingDistribution`] = wrap('Boolean', hsaAssumedAnswers.qualifiedHsaFundingDistribution);
    facts[`${filer}/writableChangeInMaritalStatusDuringTaxYear`] =
      enumValue('/changeInMaritalStatusDuringTaxYearOptions', 'wasNotMarriedNorDivorcedThisYear');
    facts[`${filer}/writableHsaNonemployerContributionsTaxYear`] = wrap('Dollar', personalContributions.toFixed(2));
    if (!hasFullYearLimit) facts[`${filer}/hsaEligibleMonths`] = wrap('Int', monthsCovered);
    if (usesLastMonthRule) facts[`${filer}/hsaLastMonthRuleUsed`] = wrap('Boolean', true);
    addCollection(facts, '/hsaDistributions', distributions, ({ gross, qualifiedExpenses }) => ({
      filer: wrap('CollectionItem', { id: filerId }),
      writableGrossDistribution: wrap('Dollar', gross.toFixed(2)),
      writableQualifiedMedExpenses: wrap('Dollar', qualifiedExpenses.toFixed(2)),
      hsaDistributionCode: enumValue('/hsaDistributionCodeOptions', 'normalDistribution'),
      writableDistributionsRolloverBool: wrap('Boolean', false),
      hasWithdrawnExcessContributions: wrap('Boolean', false),
    }));
  }
  if (input.electToItemize !== undefined) {
    facts['/electToItemize'] = wrap('Boolean', input.electToItemize);
  }
  if (input.form8960Line9bOverride !== undefined) {
    facts['/form8960Line9bOverride'] = wrap('Dollar', input.form8960Line9bOverride.toFixed(2));
  }
  for (const field of scheduleATaxInputs) {
    const value = input[field];
    if (value !== undefined) facts[`/${field}`] = wrap('Dollar', value.toFixed(2));
  }
  addCollection(facts, '/stateEstimatedPayments', input.stateEstimatedPayments ?? [], ({ date, amount }) => ({
    date: wrap('Day', { date }),
    amount: wrap('Dollar', amount.toFixed(2)),
  }));
  if (input.federalEstimatedPayments !== undefined) {
    addCollection(facts, '/federalEstimatedPayments', input.federalEstimatedPayments, ({ date, amount }) => ({
      date: wrap('Day', { date }),
      amount: wrap('Dollar', amount.toFixed(2)),
    }));
    facts['/paidEstimatedTaxesOrFromLastYear'] = wrap('Boolean', input.federalEstimatedPayments.length > 0);
    if (input.federalEstimatedPayments.length > 0) {
      for (const [name, value] of Object.entries(estimatedPaymentsAssumedAnswers)) {
        facts[`/${name}`] = wrap('Boolean', value);
      }
    }
  }
  if (input.returnFiledAndPaidDate !== undefined) {
    facts['/returnFiledAndPaidDate'] = wrap('Day', { date: input.returnFiledAndPaidDate });
  }
  addCollection(facts, '/mortgages', input.mortgages ?? [], (mortgage) => ({
    interest: wrap('Dollar', mortgage.interest.toFixed(2)),
    points: wrap('Dollar', mortgage.points.toFixed(2)),
    outstandingPrincipal: wrap('Dollar', mortgage.outstandingPrincipal.toFixed(2)),
    originationDate: wrap('Day', { date: mortgage.originationDate }),
  }));
  addCollection(facts, '/charitableCash', input.charitableCash ?? [], (gift) => ({
    organization: wrap('String', gift.organization),
    amount: wrap('Dollar', gift.amount.toFixed(2)),
    isDonorAdvisedFund: wrap('Boolean', gift.type === 'daf'),
  }));
  addCollection(facts, '/charitableNoncash', input.charitableNoncash ?? [], (gift) => ({
    organization: wrap('String', gift.organization),
    isDonorAdvisedFund: wrap('Boolean', gift.type === 'daf'),
    description: wrap('String', gift.description),
    dateAcquired: wrap('Day', { date: gift.dateAcquired }),
    dateGiven: wrap('Day', { date: gift.dateGiven }),
    fairMarketValue: wrap('Dollar', gift.fairMarketValue.toFixed(2)),
    basis: wrap('Dollar', gift.basis.toFixed(2)),
    publiclyTraded: wrap('Boolean', gift.publiclyTraded),
  }));
  const charitableCarryovers = input.carryoverIn?.charitable?.filter((entry) =>
    isEligibleCharitableCarryover(entry, input.taxYear)
  ) ?? [];
  addCollection(facts, '/charitableCarryovers', charitableCarryovers, (entry) => ({
    contributionYear: wrap('Int', entry.contributionYear),
    ...Object.fromEntries(charityCategories.map((category) =>
      [category, wrap('Dollar', (category === entry.category ? entry.amount : 0).toFixed(2))]
    )),
  }));
  addStatements(facts, '/interestReports', input.form1099Ints ?? [], interestBoxFacts, {
    filer: wrap('CollectionItem', { id: filerId }),
    has1099: wrap('Boolean', true),
  });
  addStatements(facts, '/form1099Divs', input.form1099Divs ?? [], dividendBoxFacts);
  addCollection(facts, '/retirementDistributions', input.retirementDistributions ?? [], (distribution) => ({
    payer: wrap('String', distribution.payer),
    gross: wrap('Dollar', distribution.gross.toFixed(2)),
    pretax: wrap('Dollar', distribution.pretax.toFixed(2)),
    date: wrap('Day', { date: distribution.date }),
    code: wrap('String', distribution.code),
    directPlan: wrap('Dollar', distribution.directPlan.toFixed(2)),
    sixtyDayPlan: wrap('Dollar', distribution.sixtyDayPlan.toFixed(2)),
    ...(distribution.taxableAmount !== undefined && { taxableAmount: wrap('Dollar', distribution.taxableAmount.toFixed(2)) }),
    ...(distribution.federalWithholding !== undefined && {
      writableFederalWithholding: wrap('Dollar', distribution.federalWithholding.toFixed(2)),
    }),
    ...Object.fromEntries(rolloverDestinations.map((field) => [field, wrap('Dollar', distribution[field].toFixed(2))])),
  }));
  addCollection(facts, '/form1099Qs', input.form1099Qs ?? [], ({ payer, gross, earnings, basis }) => ({
    payer: wrap('String', payer),
    gross: wrap('Dollar', gross.toFixed(2)),
    earnings: wrap('Dollar', earnings.toFixed(2)),
    basis: wrap('Dollar', basis.toFixed(2)),
  }));
  if (input.qualifiedEducationExpenses !== undefined) {
    facts['/qualifiedEducationExpenses'] = wrap('Dollar', input.qualifiedEducationExpenses.toFixed(2));
  }
  const lots = [
    ...(input.form1099Bs ?? []).flatMap(({ broker, lots }) => lots.map((lot) => ({ ...lot, broker }))),
    ...(input.otherSales ?? []).map((lot) => ({ ...lot, broker: '' })),
  ];
  const lotIds = lots.map((_, index) => uuidV5(`/form8949Lots/${index}`, namespace));
  facts['/form8949Lots'] = wrap('Collection', { items: lotIds });
  lots.forEach((lot, index) => {
    const path = `/form8949Lots/#${lotIds[index]}`;
    // The graph has no string concatenation. Form 8949 orders combined codes alphabetically.
    const codes = [
      lot.broker !== '' && lot.reportedBasis !== null &&
        lot.correctBasis !== undefined && lot.reportedBasis !== lot.correctBasis ? 'B' : '',
      lot.collectible ? 'C' : '',
      lot.broker !== '' && lot.sellingExpenses > 0 ? 'E' : '',
      lot.washSaleDisallowed > 0 ? 'W' : '',
    ];
    facts[`${path}/code`] = wrap('String', codes.join(''));
    for (const field of ['broker', 'description', 'dateAcquired'] as const) {
      facts[`${path}/${field}`] = wrap('String', lot[field]);
    }
    facts[`${path}/dateSold`] = wrap('Day', { date: lot.dateSold });
    facts[`${path}/isBrokerSale`] = wrap('Boolean', lot.broker !== '');
    facts[`${path}/isLongTerm`] = wrap('Boolean', lot.term === 'long');
    facts[`${path}/basisReportedToIrs`] = wrap('Boolean', lot.basisReportedToIrs);
    facts[`${path}/collectible`] = wrap('Boolean', lot.collectible);
    for (const field of ['proceeds', 'reportedBasis', 'correctBasis', 'accruedMarketDiscount', 'washSaleDisallowed', 'sellingExpenses'] as const) {
      const value = lot[field];
      if (value !== null && value !== undefined) facts[`${path}/${field}`] = wrap('Dollar', value.toFixed(2));
    }
  });
  facts['/priorShortTermCapitalLoss'] = wrap('Dollar', (input.carryoverIn?.shortTermCapitalLoss ?? 0).toFixed(2));
  facts['/priorLongTermCapitalLoss'] = wrap('Dollar', (input.carryoverIn?.longTermCapitalLoss ?? 0).toFixed(2));
  for (const field of ['priorYearTax', 'priorYearAgi'] as const) {
    const value = input.carryoverIn?.[field];
    if (value !== undefined) facts[`/${field}`] = wrap('Dollar', value.toFixed(2));
  }
  const { priorYearReturn, citizenOrResidentAllPriorYear } = input.carryoverIn ?? {};
  if (priorYearReturn !== undefined) {
    facts['/priorYearReturnFiledFullYear'] = wrap('Boolean', priorYearReturn === 'filedFullYear');
  }
  if (citizenOrResidentAllPriorYear !== undefined) {
    facts['/citizenOrResidentAllPriorYear'] = wrap('Boolean', citizenOrResidentAllPriorYear);
  }
  return facts;
}
