import { readFileSync } from 'node:fs';
import { extname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadDictionary } from './dictionary.js';
import { explain, maxExplainDepth } from './explain.js';
import type { ExplainNode } from './explain.js';
import { buildGraph, concretePaths, evaluateKnockouts, readFact, validateScheduleAScope } from './graph.js';
import type { FactGraph } from './graph.js';
import { answerDefaults, parseReturn } from './input/schema.js';
import type { AnswerName } from './input/schema.js';
import { headlessScopeFacts, toPersisterReturn } from './input/toPersister.js';
import type { PersisterReturn } from './input/toPersister.js';
import { DEFAULT_TAX_YEAR, requireSupportedTaxYear } from './taxYear.js';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function loadYamlReturn(text: string, writeError: (line: string) => void): PersisterReturn {
  const input = parseReturn(text);
  const assumed = (Object.keys(answerDefaults) as AnswerName[]).filter((name) =>
    !Object.hasOwn(input.answers ?? {}, name)
  );
  if (assumed.length > 0) {
    writeError('Assumed answers:');
    for (const name of assumed) writeError(`  ${name}: ${answerDefaults[name]}`);
  }
  return toPersisterReturn(input);
}

function loadPersisterReturn(file: string, writeError: (line: string) => void): PersisterReturn {
  const text = readFileSync(file, 'utf8');
  const extension = extname(file).toLowerCase();
  if (extension === '.yaml' || extension === '.yml') {
    return loadYamlReturn(text, writeError);
  }
  const input: unknown = JSON.parse(text);
  const envelope = isRecord(input) && Object.hasOwn(input, 'facts') ? input : undefined;
  const facts = envelope ? envelope.facts : input;
  if (!isRecord(facts)) {
    throw new Error(`Expected a persister facts object in '${file}'`);
  }
  const taxYear = envelope && Object.hasOwn(envelope, 'taxYear')
    ? requireSupportedTaxYear(envelope.taxYear)
    : DEFAULT_TAX_YEAR;
  return { taxYear, facts };
}

function loadGraph(file: string, writeError: (line: string) => void) {
  const { taxYear, facts } = loadPersisterReturn(file, writeError);
  const graph = buildGraph(loadDictionary({ taxYear }), { ...facts, ...headlessScopeFacts });
  validateScheduleAScope(graph);
  return graph;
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

function warnAboutStandardDeductionCarryover(graph: FactGraph, writeError: (line: string) => void): void {
  const standard = readFact(graph, '/wantsStandardDeduction');
  if (!standard.complete || standard.value !== 'true') return;

  const hasCarryover = [
    '/charityCarryoverOutCapitalGain30',
    '/charityCarryoverOutOther50',
    '/charityCarryoverOutCash60',
  ].some((path) => {
    const carryover = readFact(graph, path);
    return carryover.complete && Number(carryover.value) > 0;
  });
  if (hasCarryover) {
    writeError('Warning: charitable carryover computed in a standard-deduction year; Pub 526 special rules may change it');
  }
}

export function runCli([command, file, ...paths]: string[], writeLine = console.log, writeError = console.error): void {
  if (command === 'persist') {
    if (!file || paths.length !== 0) throw new Error('Usage: tsx src/cli.ts persist <return.yaml>');
    const input = loadYamlReturn(readFileSync(file, 'utf8'), writeError);
    const document = input.taxYear === DEFAULT_TAX_YEAR ? { facts: input.facts } : input;
    writeLine(JSON.stringify(document, null, 2));
    return;
  }

  if (command === 'explain') {
    const [path, option, depthText] = paths;
    if (!file || !path || (paths.length !== 1 &&
        (paths.length !== 3 || option !== '--depth' || !/^\d+$/.test(depthText)))) {
      throw new Error('Usage: tsx src/cli.ts explain <persister.json|return.yaml> <factPath> [--depth N]');
    }
    const depth = depthText === undefined ? undefined : Number(depthText);
    if (depth !== undefined && depth > maxExplainDepth) {
      throw new Error(`Maximum explain depth is ${maxExplainDepth}`);
    }
    writeError('Note: shows all static dependencies, including formula branches not taken.');
    const graph = loadGraph(file, writeError);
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
    throw new Error('Usage: tsx src/cli.ts eval <persister.json|return.yaml> <factPath>... [--verbose]');
  }

  const graph = loadGraph(file, writeError);
  warnAboutLotTerms(graph, writeError);
  warnAboutDonatedLossProperty(graph, writeError);
  warnAboutStandardDeductionCarryover(graph, writeError);
  const { fired, unresolved } = evaluateKnockouts(graph);
  if (!readFact(graph, '/totalTax').complete) {
    const blocker = fired.find(({ path }) => path === '/totalTaxIsIncomplete');
    writeError(`Warning: /totalTax is incomplete${blocker ? ` (${blocker.instancePath})` : ''}`);
  }
  const firedScope = fired.filter(({ category }) => category === 'tax-scope');
  const unresolvedScope = unresolved.filter(({ category }) => category === 'tax-scope');
  if (firedScope.length > 0) {
    writeError(`Warning: DF tax-scope knockouts fired: ${firedScope.map(({ instancePath }) => instancePath).join(', ')}`);
  }
  if (unresolvedScope.length > 0) {
    writeError(`${unresolvedScope.length} tax-scope knockout checks unresolved`);
    if (paths.includes('--verbose')) {
      writeError(`Unresolved tax-scope checks: ${unresolvedScope.map(({ instancePath }) => instancePath).join(', ')}`);
    }
  }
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
