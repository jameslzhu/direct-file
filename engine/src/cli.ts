import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { stringify } from 'yaml';
import {
  charitableCarryoverFloorWarning, createCarryoverFile, describeExpiredCharity, expiredCharitableCarryovers,
  standardDeductionCarryoverWarning,
} from './carryover.js';
import { explain } from './explain.js';
import type { ExplainNode } from './explain.js';
import { concretePaths, evaluateKnockouts, readFact } from './graph.js';
import type { FactGraph } from './graph.js';
import { answerDefaults, missingPriorYearReturn, parseReturn } from './input/schema.js';
import type { ReturnInput } from './input/schema.js';
import type { AnswerName } from './input/schema.js';
import { estimatedPaymentsAssumedAnswers, hsaAssumedAnswers, toPersisterReturn } from './input/toPersister.js';
import { loadReturn } from './load.js';
import { DEFAULT_TAX_YEAR } from './taxYear.js';

function reportAssumptions(input: ReturnInput, writeError: (line: string) => void): void {
  const assumed = (Object.keys(answerDefaults) as AnswerName[]).filter((name) =>
    !Object.hasOwn(input.answers ?? {}, name)
  );
  const hasEstimates = (input.federalEstimatedPayments?.length ?? 0) > 0;
  if (assumed.length > 0 || input.hsa || hasEstimates) {
    writeError('Assumed answers:');
    for (const name of assumed) writeError(`  ${name}: ${answerDefaults[name]}`);
    if (input.hsa) {
      for (const [name, value] of Object.entries(hsaAssumedAnswers)) writeError(`  hsa.${name}: ${value}`);
    }
    if (hasEstimates) {
      for (const [name, value] of Object.entries(estimatedPaymentsAssumedAnswers)) writeError(`  ${name}: ${value}`);
    }
  }
  for (const note of input.carryoverIn?.notes ?? []) writeError(`Prior-year carryover note: ${note}`);
  for (const entry of expiredCharitableCarryovers(input)) writeError(describeExpiredCharity(entry));
}

// Parses, builds and scope-checks a return file, then reports what the engine assumed.
function loadYamlReturn(file: string, writeError: (line: string) => void) {
  const { input, graph } = loadReturn(readFileSync(file, 'utf8'));
  reportAssumptions(input, writeError);
  return { input, graph, taxYear: input.taxYear };
}

// Prior-year facts are optional unless the request reaches Form 2210. YAML parsing already
// requires tax and AGI for a filed return, and residency when the tax is zero.
function requireForm2210Inputs(graph: FactGraph, paths: string[]): void {
  if (paths.some((path) => /^\/form2210/.test(path)) && !readFact(graph, '/priorYearReturnFiledFullYear').complete) {
    throw new Error(missingPriorYearReturn);
  }
}

function reportLine9b(graph: FactGraph, writeError: (line: string) => void): void {
  const method = readFact(graph, '/form8960Line9bMethod');
  if (!method.complete || method.value === 'none') return;

  const applied = readFact(graph, '/form8960Line9b');
  const computed = readFact(graph, '/form8960Line9bComputed');
  const pre = readFact(graph, '/form8960Line9bPreSection68');
  const reduction = computed.complete && pre.complete && Number(computed.value) < Number(pre.value)
    ? `; §68 reduced from ${pre.value}` : '';
  writeError(`Form 8960 line 9b: ${applied.complete ? applied.value : 'incomplete'} (${method.value}; ratio ${computed.complete ? computed.value : 'incomplete'}${reduction})`);

  if (method.value === 'override') {
    const override = readFact(graph, '/form8960Line9bOverride');
    const deducted = readFact(graph, '/form8960StateIncomeTaxDeducted');
    if (override.complete && deducted.complete && Number(override.value) > Number(deducted.value)) {
      writeError(`Warning: Form 8960 line 9b override ${override.value} exceeds the state income tax deducted (${deducted.value})`);
    }
  }
}

function warnAboutLotTerms(graph: FactGraph, writeError: (line: string) => void): void {
  for (const path of concretePaths(graph, '/form8949Lots/*') ?? []) {
    const acquired = readFact(graph, `${path}/dateAcquired`);
    const sold = readFact(graph, `${path}/dateSold`);
    const term = readFact(graph, `${path}/isLongTerm`);
    if (!acquired.complete || !sold.complete || !term.complete) continue;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(acquired.value)) continue;

    const acquisitionYear = Number(acquired.value.slice(0, 4));
    const anniversary = String(acquisitionYear + 1).padStart(4, '0') + acquired.value.slice(4);
    const datesIndicateLongTerm = sold.value > anniversary;
    const markedLongTerm = term.value === 'true';
    if (datesIndicateLongTerm !== markedLongTerm) {
      writeError(`Warning: ${path} is marked ${markedLongTerm ? 'long-term' : 'short-term'}, but its dates (${acquired.value} to ${sold.value}) suggest ${datesIndicateLongTerm ? 'long-term' : 'short-term'} treatment. Wash-sale tacking and inheritance can legitimately affect the holding period.`);
    }
  }
}

function warnAboutDonatedLossProperty(graph: FactGraph, writeError: (line: string) => void): void {
  for (const path of concretePaths(graph, '/charitableNoncash/*') ?? []) {
    const loss = readFact(graph, `${path}/isLossProperty`);
    if (loss.complete && loss.value === 'true') {
      writeError(`Warning: ${path} has fair market value below basis. Its contribution value is its fair market value.`);
    }
  }
}

function warnAboutTraditionalIraBasis(graph: FactGraph, writeError: (line: string) => void): void {
  for (const path of concretePaths(graph, '/retirementDistributions/*') ?? []) {
    const basis = readFact(graph, `${path}/traditionalIraAfterTax`);
    if (basis.complete && Number(basis.value) > 0) {
      writeError(`Warning: ${path}: after-tax amount rolled to a traditional IRA creates IRA basis — track it for Form 8606 in later years ($${basis.value})`);
    }
  }
}

function reportScopeWarnings(graph: FactGraph, taxYear: number, writeError: (line: string) => void, verbose = false) {
  const lastMonthRule = readFact(graph, '/primaryFiler/hsaLastMonthRuleUsed');
  if (lastMonthRule.complete && lastMonthRule.value === 'true') {
    writeError(`HSA last-month rule used: you must stay HSA-eligible through December 31, ${taxYear + 1} (testing period) or the extra contribution becomes income plus 10% tax in that year`);
  }
  reportLine9b(graph, writeError);
  warnAboutLotTerms(graph, writeError);
  warnAboutDonatedLossProperty(graph, writeError);
  warnAboutTraditionalIraBasis(graph, writeError);
  const standardWarning = standardDeductionCarryoverWarning(graph);
  if (standardWarning) writeError(standardWarning);
  const charityFloorWarning = charitableCarryoverFloorWarning(graph);
  if (charityFloorWarning) writeError(charityFloorWarning);
  const amtAdjustment = readFact(graph, '/form6251Line3');
  if (amtAdjustment.complete && Number(amtAdjustment.value) !== 0) {
    writeError('Warning: unconfirmed behavior (T12): AMT reverses the 5.4% itemized cut (§56(b)(1)(F)) on Form 6251 line 3; revisit when the final 2026 Form 6251 instructions are published');
  }
  const { fired, unresolved } = evaluateKnockouts(graph);
  const amt = readFact(graph, '/form6251Line11');
  const owesAmt = amt.complete && Number(amt.value) > 0;
  if (owesAmt) {
    const standard = readFact(graph, '/wantsStandardDeduction');
    const itemized = readFact(graph, '/scheduleALine18');
    if (standard.complete && standard.value === 'true' && itemized.complete && Number(itemized.value) > 0) {
      writeError('Warning: AMT is due; electing to itemize (electToItemize: true) may lower total tax — compare both');
    }
  }
  if (!readFact(graph, '/totalTax').complete) {
    const blocker = fired.find(({ path }) => path === '/totalTaxIsIncomplete');
    writeError(`Warning: /totalTax is incomplete${blocker ? ` (${blocker.instancePath})` : ''}`);
    if (owesAmt) {
      writeError("low-income AMT case needs saver's credit/CTC answers not supported by the headless input");
    }
  }
  const unresolvedScope = unresolved.filter(({ category }) => category === 'tax-scope');
  if (unresolvedScope.length > 0) {
    writeError(`${unresolvedScope.length} tax-scope knockout checks unresolved`);
    if (verbose) {
      writeError(`Unresolved tax-scope checks: ${unresolvedScope.map(({ instancePath }) => instancePath).join(', ')}`);
    }
  }
}

function firedScopeKnockouts(graph: FactGraph): string[] {
  return evaluateKnockouts(graph).fired.filter(({ category }) => category === 'tax-scope')
    .map(({ instancePath }) => instancePath);
}

// A fired Direct File tax-scope knockout means the engine's answer is not valid for this return.
function requireNoScopeKnockouts(graph: FactGraph): void {
  const fired = firedScopeKnockouts(graph);
  if (fired.length > 0) throw new Error(`DF tax-scope knockouts fired: ${fired.join(', ')}`);
}

export function runCli([command, file, ...paths]: string[], writeLine = console.log, writeError = console.error): void {
  if (command === 'carryover') {
    if (!file || paths.length !== 0) throw new Error('Usage: tsx src/cli.ts carryover <return.yaml>');
    const { input, graph, taxYear } = loadYamlReturn(file, writeError);
    reportScopeWarnings(graph, taxYear, writeError);
    requireNoScopeKnockouts(graph);
    writeLine(stringify(createCarryoverFile(input, graph)).trimEnd());
    return;
  }

  if (command === 'persist') {
    if (!file || paths.length !== 0) throw new Error('Usage: tsx src/cli.ts persist <return.yaml>');
    const parsed = parseReturn(readFileSync(file, 'utf8'));
    reportAssumptions(parsed, writeError);
    const input = toPersisterReturn(parsed);
    const document = input.taxYear === DEFAULT_TAX_YEAR ? { facts: input.facts } : input;
    writeLine(JSON.stringify(document, null, 2));
    return;
  }

  if (command === 'explain') {
    const [path, option, depthText] = paths;
    if (!file || !path || (paths.length !== 1 &&
        (paths.length !== 3 || option !== '--depth' || !/^\d+$/.test(depthText)))) {
      throw new Error('Usage: tsx src/cli.ts explain <return.yaml> <factPath> [--depth N]');
    }
    const depth = depthText === undefined ? undefined : Number(depthText);
    writeError('Note: shows all static dependencies, including formula branches not taken.');
    const { graph } = loadYamlReturn(file, writeError);
    requireForm2210Inputs(graph, [path]);
    const fired = firedScopeKnockouts(graph);
    if (fired.length > 0) writeError(`Warning: DF tax-scope knockouts fired: ${fired.join(', ')}`);
    function print(node: ExplainNode, indent: string): void {
      const value = node.complete ? node.value : 'incomplete';
      writeLine(`${indent}${node.path}\t${value}${node.repeated ? ' (see above)' : ''}`);
      for (const child of node.children) print(child, `${indent}  `);
    }
    print(explain(graph, path, depth), '');
    return;
  }

  const factPaths = paths.filter((path) => path !== '--verbose');
  if (command !== 'eval' || !file || factPaths.length === 0 || factPaths.some((path) => path.startsWith('--'))) {
    throw new Error('Usage: tsx src/cli.ts eval <return.yaml> <factPath>... [--verbose]');
  }

  const { graph, taxYear } = loadYamlReturn(file, writeError);
  requireForm2210Inputs(graph, factPaths);
  reportScopeWarnings(graph, taxYear, writeError, paths.includes('--verbose'));
  requireNoScopeKnockouts(graph);
  for (const path of factPaths) {
    const result = readFact(graph, path);
    writeLine(`${path}\t${result.complete ? result.value : 'incomplete'}`);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    runCli(process.argv.slice(2));
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}
