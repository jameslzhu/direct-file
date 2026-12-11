import { v5 as uuidV5 } from 'uuid';
import type { TaxYear } from '../taxYear.js';
import { answerDefaults } from './schema.js';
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

export function toPersister(input: ReturnInput): Record<string, unknown> {
  const answers = { ...answerDefaults, ...input.answers };
  const filerId = uuidV5('/filers/0', namespace);
  const secondaryFilerId = uuidV5('/filers/1', namespace);
  const filer = `/filers/#${filerId}`;
  const tin = input.filer.tin;
  const w2Ids = input.w2s.map((_, index) => uuidV5(`/formW2s/${index}`, namespace));
  const facts: Record<string, unknown> = {
    '/filingStatus': wrap('Enum', { enumOptionsPath: '/filingStatusOptions', value: [input.filingStatus] }),
    '/filers': wrap('Collection', { items: [filerId, secondaryFilerId] }),
    [`${filer}/isPrimaryFiler`]: wrap('Boolean', true),
    [`${filer}/dateOfBirth`]: wrap('Day', { date: input.filer.dateOfBirth }),
    [`${filer}/tin`]: wrap('Tin', { area: tin.slice(0, 3), group: tin.slice(3, 5), serial: tin.slice(5) }),
    [`${filer}/canBeClaimed`]: wrap('Boolean', answers.canBeClaimed),
    [`${filer}/isBlind`]: wrap('Boolean', answers.isBlind),
    [`/filers/#${secondaryFilerId}/isPrimaryFiler`]: wrap('Boolean', false),
    '/formW2s': wrap('Collection', { items: w2Ids }),
    '/interestReports': wrap('Collection', { items: [] }),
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
  });
  return facts;
}
