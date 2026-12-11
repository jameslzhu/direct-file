import { v5 as uuidV5 } from 'uuid';
import type { TaxYear } from '../taxYear.js';
import { answerDefaults, dividendBoxFacts, interestBoxFacts } from './schema.js';
import type { ReturnInput } from './schema.js';

const namespace = '9ffb5b12-9ef2-49e8-aa21-1ba7aa3f3416';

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

function addStatements<Box extends string>(
  facts: Record<string, unknown>,
  collection: string,
  statements: readonly ({ payer: string } & Record<Box, number | boolean>)[],
  boxFacts: Record<Box, string>,
  itemFacts: Record<string, unknown> = {},
): void {
  const ids = statements.map((_, index) => uuidV5(`${collection}/${index}`, namespace));
  facts[collection] = wrap('Collection', { items: ids });
  statements.forEach((statement, index) => {
    const path = `${collection}/#${ids[index]}`;
    facts[`${path}/payer`] = wrap('String', statement.payer);
    for (const [name, value] of Object.entries(itemFacts)) facts[`${path}/${name}`] = value;
    for (const box of Object.keys(boxFacts) as Box[]) {
      const value = statement[box];
      facts[`${path}/${boxFacts[box]}`] = typeof value === 'boolean'
        ? wrap('Boolean', value)
        : wrap('Dollar', value.toFixed(2));
    }
  });
}

export const headlessScopeFacts = {
  // Satisfies the UI gate in /deductionsSectionComplete because the headless engine has no deductions screen.
  '/flowHasSeenDeductions': wrap('Boolean', true),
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
  });
  addStatements(facts, '/interestReports', input.form1099Ints ?? [], interestBoxFacts, {
    filer: wrap('CollectionItem', { id: filerId }),
    has1099: wrap('Boolean', true),
  });
  addStatements(facts, '/form1099Divs', input.form1099Divs ?? [], dividendBoxFacts);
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
  return facts;
}
