import { concretePaths, readFact } from './graph.js';
import type { FactGraph } from './graph.js';
import {
  charitableCarryoverYears, charityCategories, isEligibleCharitableCarryover,
} from './input/schema.js';
import type { CarryoverFile, CharitableCarryover, ReturnInput } from './input/schema.js';

export function standardDeductionCarryoverWarning(graph: FactGraph): string | undefined {
  const standard = readFact(graph, '/wantsStandardDeduction');
  if (!standard.complete || standard.value !== 'true') return;
  const hasCarryover = charityCategories.some((category) => {
    const carryover = readFact(graph, `/charityCarryoverOut${capitalize(category)}`);
    return carryover.complete && Number(carryover.value) > 0;
  });
  if (hasCarryover) {
    return 'Warning: charitable carryover computed in a standard-deduction year; Pub 526 special rules may change it';
  }
}

export function charitableCarryoverFloorWarning(graph: FactGraph): string | undefined {
  const applied = charityCategories.some((category) => {
    const disallowed = readFact(graph, `/charityCarryoverFloorDisallowed${capitalize(category)}`);
    return disallowed.complete && Number(disallowed.value) > 0;
  });
  if (applied) {
    return 'Warning: unconfirmed behavior (T13): the 0.5% floor was applied to charitable carryovers; revisit when the 2026 Pub 526 is published';
  }
}

function capitalize(category: string): string {
  return category[0].toUpperCase() + category.slice(1);
}

function requiredCents(graph: FactGraph, path: string): number {
  const result = readFact(graph, path);
  if (!result.complete) throw new Error(`Cannot export carryover with incomplete fact ${path}`);
  return Math.round(Number(result.value) * 100);
}

export function describeExpiredCharity(entry: CharitableCarryover): string {
  return `Expired charitable carryover: ${entry.category}, contribution year ${entry.contributionYear}, $${entry.amount.toFixed(2)}`;
}

export function expiredCharitableCarryovers(input: ReturnInput): CharitableCarryover[] {
  return input.carryoverIn?.charitable?.filter((entry) =>
    entry.amount > 0 && !isEligibleCharitableCarryover(entry, input.taxYear)
  ) ?? [];
}

export function createCarryoverFile(input: ReturnInput, graph: FactGraph): CarryoverFile {
  const { taxYear } = input;
  const notes = expiredCharitableCarryovers(input).map(describeExpiredCharity);
  const charitable: CharitableCarryover[] = [];
  const entries = (input.carryoverIn?.charitable ?? []).filter((entry) =>
    isEligibleCharitableCarryover(entry, taxYear)
  ).sort((a, b) => a.contributionYear - b.contributionYear);
  const floorTreatment = readFact(graph, '/charityCarriesFloorDisallowance');
  const carriesFloor = floorTreatment.complete && floorTreatment.value === 'true';

  for (const category of charityCategories) {
    const suffix = capitalize(category);
    // Use the oldest gifts first. When floor disallowance is lost, remove it along with the deduction.
    let consumed = requiredCents(graph, `/charityCarryoverAllowed${suffix}`);
    if (carriesFloor) consumed -= requiredCents(graph, `/charityCarryoverFloorDisallowed${suffix}`);
    for (const entry of entries.filter((gift) => gift.category === category)) {
      const cents = Math.round(entry.amount * 100);
      const used = Math.min(cents, consumed);
      consumed -= used;
      if (cents === used) continue;
      const remainder = { ...entry, amount: (cents - used) / 100 };
      if (taxYear - entry.contributionYear === charitableCarryoverYears) {
        notes.push(describeExpiredCharity(remainder));
      } else {
        charitable.push(remainder);
      }
    }
    const currentYear = requiredCents(graph, `/charityCarryoverOut${suffix}`);
    if (currentYear > 0) charitable.push({ category, contributionYear: taxYear, amount: currentYear / 100 });
  }

  const standardWarning = standardDeductionCarryoverWarning(graph);
  if (standardWarning) notes.push(standardWarning);
  if (input.hsa) {
    notes.push('HSA: no outstanding excess contributions in the supported return.');
    const lastMonth = readFact(graph, '/primaryFiler/hsaLastMonthRuleUsed');
    if (lastMonth.complete && lastMonth.value === 'true') {
      notes.push(`HSA last-month rule testing period ends December 31, ${taxYear + 1}. Loss of eligibility can trigger testing-period income and additional tax.`);
    }
  }
  const iraBasisAdded = (concretePaths(graph, '/retirementDistributions/*') ?? []).reduce(
    (cents, path) => cents + requiredCents(graph, `${path}/traditionalIraAfterTax`), 0
  ) / 100;
  if (iraBasisAdded > 0) {
    notes.push(`Traditional IRA basis added by after-tax rollovers: $${iraBasisAdded.toFixed(2)}. Track for Form 8606.`);
  }
  if (input.afterTax401kBasisYearEnd === undefined && input.carryoverIn?.afterTax401kBasis !== undefined) {
    notes.push(`Prior year-end after-tax 401(k) basis: $${input.carryoverIn.afterTax401kBasis.toFixed(2)}. Current year-end basis was not supplied.`);
  }

  const priorYearTax = requiredCents(graph, '/taxForNextYearForm2210Line8') / 100;
  if (priorYearTax === 0) {
    notes.push('For next year’s Form 2210, supply citizenOrResidentAllPriorYear in priorYear to determine the zero-tax exception.');
  }
  return {
    schemaVersion: 1,
    fromTaxYear: taxYear,
    capitalLoss: {
      shortTerm: requiredCents(graph, '/shortTermCapitalLossCarryover') / 100,
      longTerm: requiredCents(graph, '/longTermCapitalLossCarryover') / 100,
    },
    charitable,
    priorYear: { tax: priorYearTax, agi: requiredCents(graph, '/agi') / 100, returnStatus: 'filedFullYear' },
    ...(input.afterTax401kBasisYearEnd !== undefined && { afterTax401kBasis: input.afterTax401kBasisYearEnd }),
    iraBasisAdded,
    notes,
  };
}
