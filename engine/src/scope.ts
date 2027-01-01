import { concretePaths, readFact } from './graph.js';
import type { FactGraph } from './graph.js';

function isUnderAge59AndHalf(dateOfBirth: string, distributionDate: string): boolean {
  const birthDate = new Date(dateOfBirth);
  const halfBirthday = new Date(birthDate);
  // Start at the last day of the target month to handle shorter months.
  halfBirthday.setUTCFullYear(birthDate.getUTCFullYear() + 59, birthDate.getUTCMonth() + 7, 0);
  halfBirthday.setUTCDate(Math.min(birthDate.getUTCDate(), halfBirthday.getUTCDate()));
  return new Date(distributionDate) < halfBirthday;
}

const cents = (value: string) => Math.round(Number(value) * 100);

function complete(graph: FactGraph, path: string): string {
  const fact = readFact(graph, path);
  if (!fact.complete) throw new Error(`Incomplete scope check input: ${path}`);
  return fact.value;
}

function sumCents(graph: FactGraph, itemPath: string, field: string): number {
  return (concretePaths(graph, itemPath) ?? []).reduce((sum, path) => {
    const fact = readFact(graph, `${path}/${field}`);
    return sum + (fact.complete ? cents(fact.value) : 0);
  }, 0);
}

// Every graph-based guard that rejects a return the engine cannot compute correctly.
// Checks on the YAML alone live in parseReturn; this list needs the evaluated graph.
// The guards below are independent and only read facts.
export function checkScope(graph: FactGraph): void {
  // The worksheet tax copies (J11) are written for a single filer and do not test the status.
  const filingStatus = readFact(graph, '/isFilingStatusSingle');
  if (!filingStatus.complete || filingStatus.value !== 'true') throw new Error('only filingStatus single is supported');

  const estimatedPayments = concretePaths(graph, '/federalEstimatedPayments/*') ?? [];
  if (estimatedPayments.length > 0) {
    // A late fourth-quarter payment still counts on line 26; Form 2210 treats it as late.
    const taxDay = complete(graph, '/defaultTaxDay');
    for (const [index, path] of estimatedPayments.entries()) {
      if (complete(graph, `${path}/date`) > taxDay) {
        throw new Error(`federalEstimatedPayments[${index}].date must be on or before ${taxDay}. Report a later payment with an extension or the return, which this engine does not support.`);
      }
    }
  }

  // Schedule A: acquisition debt above the limit needs the Publication 936 worksheet.
  const mortgageLimit = readFact(graph, '/scheduleAMortgageLimitExceeded');
  if (!mortgageLimit.complete) throw new Error('Incomplete Schedule A scope check: /scheduleAMortgageLimitExceeded');
  if (mortgageLimit.value === 'true') {
    throw new Error('Mortgage interest with acquisition debt above the limit requires the Publication 936 worksheet and is not supported');
  }

  // Charitable carryover: the engine cannot model one in a standard-deduction year.
  if ((concretePaths(graph, '/charitableCarryovers/*') ?? []).length > 0) {
    const standard = readFact(graph, '/wantsStandardDeduction');
    if (!standard.complete) throw new Error('Incomplete deduction choice for charitable carryover');
    if (standard.value === 'true') throw new Error('charitable carryover in a standard-deduction year not supported');
  }

  // Form 8960 line 9b: an override only means something when itemizing.
  const override = readFact(graph, '/form8960Line9bOverride');
  const standardDeduction = readFact(graph, '/wantsStandardDeduction');
  if (override.complete && Number(override.value) > 0 && standardDeduction.complete && standardDeduction.value === 'true') {
    throw new Error('Form 8960 line 9b requires itemizing');
  }

  // Form 1099-R: the engine models only the traditional-first allocation and no early-distribution penalty.
  const dateOfBirth = readFact(graph, '/primaryFiler/dateOfBirth');
  for (const path of concretePaths(graph, '/retirementDistributions/*') ?? []) {
    const date = readFact(graph, `${path}/date`);
    const code = readFact(graph, `${path}/code`);
    const pretaxCash = readFact(graph, `${path}/pretaxCash`);
    const taxable = readFact(graph, `${path}/taxable`);
    const box2a = readFact(graph, `${path}/taxableAmount`);
    const withholding = readFact(graph, `${path}/writableFederalWithholding`);
    const sixtyDayPlan = readFact(graph, `${path}/sixtyDayPlan`);
    const pretaxToSixtyDayTraditional = readFact(graph, `${path}/pretaxToSixtyDayTraditional`);
    const iraBasis = readFact(graph, `${path}/traditionalIraAfterTax`);
    if (!dateOfBirth.complete || !date.complete || !code.complete || !pretaxCash.complete || !taxable.complete ||
        !sixtyDayPlan.complete || !pretaxToSixtyDayTraditional.complete || !iraBasis.complete) {
      throw new Error(`${path}: incomplete retirement distribution inputs`);
    }
    if (Number(pretaxCash.value) > 0 && (code.value === '1' || isUnderAge59AndHalf(dateOfBirth.value, date.value))) {
      throw new Error(`${path}: pretax cash with code 1 or before age 59½ requires Form 5329 Part I, which is not supported`);
    }
    if (Number(sixtyDayPlan.value) > Number(pretaxToSixtyDayTraditional.value)) {
      throw new Error(`${path}: a 60-day rollover of after-tax amounts into an employer plan is not supported`);
    }
    if (box2a.complete && Number(box2a.value) !== Number(taxable.value)) {
      throw new Error(`${path}: plan allocated pretax differently than traditional-first; not supported`);
    }
    if (Number(pretaxCash.value) > 0 && !withholding.complete) {
      throw new Error(`${path}: federalWithholding (Form 1099-R box 4) is required when pretax cash remains`);
    }
  }

  // HSA: contributions above the limit need Form 5329.
  const hsaContributions = ['/primaryFilerTotalHsaContributionsFromW2s', '/primaryFiler/writableHsaNonemployerContributionsTaxYear',
    '/primaryFiler/writableHsaNonemployerContributionsTaxYearPlusOne']
    .reduce((sum, path) => {
      const fact = readFact(graph, path);
      return sum + (fact.complete ? cents(fact.value) : 0);
    }, 0);
  if (hsaContributions > 0) {
    const limit = readFact(graph, '/primaryFiler/hsaTotalContributionLimit');
    if (!limit.complete) throw new Error('Incomplete HSA contribution limit. Check HDHP coverage and HSA activity');
    if (hsaContributions > cents(limit.value)) {
      throw new Error('excess HSA contributions: withdraw before the deadline; Form 5329 not supported');
    }
  }

  // Foreign tax: above the IRC 904(j) election limit the credit needs Form 1116.
  const foreignTax = readFact(graph, '/foreignTaxCreditRequiresForm1116');
  if (foreignTax.complete && foreignTax.value === 'true') {
    throw new Error('Foreign tax paid on Forms 1099 exceeds the election limit ($300 for a single filer). Form 1116 not supported');
  }

  const eitcLimit = cents(complete(graph, '/eitcNoChildrenNonJointCompletedPhaseout'));
  if (cents(complete(graph, '/employerIncomeSubtotal')) < eitcLimit && cents(complete(graph, '/agi')) < eitcLimit) {
    throw new Error('Earned Income Tax Credit (EITC) may apply and is not supported');
  }

  // Form 8615: a filer under 24 at year end with unearned income above the threshold needs the child tax.
  const taxYear = Number(complete(graph, '/taxYear'));
  if (dateOfBirth.complete && taxYear - new Date(dateOfBirth.value).getUTCFullYear() < 24) {
    const interest = sumCents(graph, '/interestReports/*', 'writable1099Amount') +
      sumCents(graph, '/interestReports/*', 'writableInterestOnGovernmentBonds');
    const dividends = sumCents(graph, '/form1099Divs/*', 'writableOrdinaryDividends');
    const hasCapitalIncome = (concretePaths(graph, '/form8949Lots/*') ?? []).length > 0 ||
      sumCents(graph, '/form1099Divs/*', 'writableCapitalGainDistributions') > 0;
    const hasUnearnedIncome = hasCapitalIncome || interest + dividends > 0 ||
      (concretePaths(graph, '/retirementDistributions/*') ?? []).length > 0 ||
      (concretePaths(graph, '/form1099Qs/*') ?? []).length > 0;
    if (hasUnearnedIncome) {
      let unearned = interest + dividends;
      for (const path of ['/netCapitalGainOrLossBeforeRounding', '/retirementDistributionsTaxable', '/form1099QTaxableEarnings']) {
        unearned += Math.max(0, cents(complete(graph, path)));
      }
      if (unearned > cents(complete(graph, '/form8615UnearnedIncomeThreshold'))) {
        throw new Error('Form 8615 (tax for certain children with unearned income) not supported');
      }
    }
  }
}
