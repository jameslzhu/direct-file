import { readdirSync, readFileSync } from 'node:fs';
import { join, posix, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { XMLParser } from 'fast-xml-parser';
import { getFactDependencies, loadDictionary } from '../src/dictionary.js';
import { buildGraph, concretePaths, evaluateKnockouts, readFact, readVector } from '../src/graph.js';
import type { FactGraph } from '../src/graph.js';
import { parseReturn } from '../src/input/schema.js';
import { toPersister } from '../src/input/toPersister.js';
import type { ConcretePath } from '../src/scalajs.js';

interface XmlFact {
  '@path': string;
  Description?: string;
  Derived?: unknown;
}

interface SourceFact {
  path: string;
  file: string;
  line: number;
  xml: XmlFact;
}

const xmlDir = fileURLToPath(new URL('../../direct-file/backend/src/main/resources/tax/', import.meta.url));
const literalTags = new Set([
  'True', 'False', 'Int', 'Dollar', 'Rational', 'String', 'Enum', 'Day', 'Month', 'Year',
]);

function elements(value: unknown): [string, unknown][] {
  if (typeof value !== 'object' || value === null) return [];
  return Object.entries(value).flatMap(([tag, child]) =>
    tag.startsWith('@') || tag.startsWith('#')
      ? []
      : (Array.isArray(child) ? child : [child]).map((item): [string, unknown] => [tag, item])
  );
}

function loadSourceFacts(sourceDir: string): Map<string, SourceFact> {
  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: '@',
    parseTagValue: false,
    ignoreDeclaration: true,
  });
  const facts = new Map<string, SourceFact>();
  for (const file of readdirSync(sourceDir).filter((name) => name.endsWith('.xml')).sort()) {
    const text = readFileSync(join(sourceDir, file), 'utf8');
    const parsed = parser.parse(text).FactDictionaryModule.Facts?.Fact as XmlFact | XmlFact[] | undefined;
    const entries = parsed === undefined ? [] : Array.isArray(parsed) ? parsed : [parsed];
    const lines: number[] = [];
    let previousIndex = 0;
    let line = 1;
    for (const match of text.matchAll(/<!--[^]*?-->|<Fact(?=\s)/g)) {
      line += text.slice(previousIndex, match.index).split('\n').length - 1;
      previousIndex = match.index;
      if (match[0] === '<Fact') lines.push(line);
    }
    if (entries.length !== lines.length) throw new Error(`Could not locate all Fact elements in ${file}`);
    entries.forEach((xml, index) => {
      const path = xml['@path'];
      facts.set(path, { path, file, line: lines[index], xml });
    });
  }
  return facts;
}

function dependencyIndex(graph: FactGraph, facts: Map<string, SourceFact>): Map<string, Set<string>> {
  const dictionary = graph.getDictionary();
  return new Map([...facts.keys()].map((path) => {
    const resolved = new Set<string>();
    function resolveDependency(dependency: string): void {
      if (resolved.has(dependency)) return;
      resolved.add(dependency);
      if (facts.has(dependency)) return;

      const parent = posix.dirname(dependency);
      if (parent === dependency) return;
      resolveDependency(parent);
      // The unknown member selector resolves aliases even for empty collections.
      const graphPath = dependency.replace(/\/\*(?=\/|$)/g, '/?');
      const canonical = graph.getFact(graphPath as ConcretePath)?.path;
      if (canonical) resolveDependency(String(canonical).replace(/\/(#[^/]+|\?)(?=\/|$)/g, '/*'));
    }
    // Module attributes name source files. DF uses a global path namespace.
    for (const dependency of getFactDependencies(dictionary, path) ?? []) {
      resolveDependency(dependency.replace(/\/:member(?=\/|$)/g, '/*'));
    }
    return [path, resolved];
  }));
}

function dependencyClosure(dependencies: Map<string, Set<string>>, root: string): Set<string> {
  const seen = new Set<string>();
  function visit(path: string): void {
    if (seen.has(path)) return;
    seen.add(path);
    for (const dependency of dependencies.get(path) ?? []) visit(dependency);
  }
  visit(root);
  return seen;
}

function literalValue(derived: unknown): string | undefined {
  const children = elements(derived);
  if (children.length !== 1) return undefined;
  const [[tag, node]] = children;
  if (!literalTags.has(tag) || elements(node).length > 0) return undefined;
  if (tag === 'True' || tag === 'False') return tag.toLowerCase();
  const value = typeof node === 'object' && node !== null && '#text' in node ? node['#text'] : node;
  return value === '' ? '""' : String(value);
}

function precisionSites(graph: FactGraph, fact: SourceFact) {
  type NumericType = 'Dollar' | 'Rational' | 'Int';
  let product = false;
  const sums = new Set<string>();

  function numericType(tag: string, node: unknown, context: string): NumericType | undefined {
    if (tag === 'Dollar' || tag === 'Rational' || tag === 'Int') return tag;
    if (tag === 'Dependency' && typeof node === 'object' && node !== null && '@path' in node) {
      const path = posix.resolve(context, String(node['@path'])).replace(/\/\*(?=\/|$)/g, '/?');
      const value = graph.getFact(path as ConcretePath)?.value as { $classData?: { name: string } } | undefined;
      const typeName = value?.$classData?.name.split('.').at(-1);
      if (typeName === 'DollarNode') return 'Dollar';
      if (typeName === 'RationalNode') return 'Rational';
      if (typeName === 'IntNode') return 'Int';
    }
    if ((tag === 'Filter' || tag === 'Find') && typeof node === 'object' && node !== null && '@path' in node) {
      context = posix.resolve(context, String(node['@path'])) + '/*';
    }
    const operands = elements(node).flatMap(([key, child]) =>
      key === 'Minuend' || key === 'Subtrahends' || key === 'Dividend' || key === 'Divisors'
        ? elements(child)
        : [[key, child] as [string, unknown]]
    );
    const childTypes = operands.map(([key, child]) => numericType(key, child, context));
    const mixed = childTypes.includes('Dollar') && childTypes.includes('Rational');
    if (tag === 'StepwiseMultiply' || (tag === 'Multiply' && mixed)) product = true;
    if ((tag === 'Add' || tag === 'Subtract') && mixed) sums.add(tag);
    if (tag === 'RoundToInt' || tag === 'Count') return 'Int';
    if (tag === 'TruncateCents') return 'Rational';
    if (['When', 'All', 'Any', 'Not', 'Equal', 'IsComplete', 'GreaterThan', 'LessThan',
      'GreaterThanOrEqual', 'LessThanOrEqual', 'Find', 'Filter'].includes(tag)) return undefined;
    if (childTypes.includes('Dollar')) return 'Dollar';
    if (childTypes.includes('Rational') || (tag === 'Divide' && childTypes.includes('Int'))) return 'Rational';
    return childTypes.find((type) => type !== undefined);
  }

  numericType('Derived', fact.xml.Derived, fact.path);
  return { product, sums: [...sums] };
}

function location({ file, line }: { file: string; line?: number }): string {
  const root = '../../direct-file/backend/src/main/resources/tax/';
  return line === undefined ? `[${file}](${root}${file})` : `[${file}:${line}](${root}${file}#L${line})`;
}

function groupedBullets(entries: string[], width: number): string[] {
  const rows = [];
  for (let start = 0; start < entries.length; start += width) {
    rows.push(`- ${entries.slice(start, start + width).join(' · ')}`);
  }
  return rows;
}

function section(title: string, lines: string[]): string {
  return [`## ${title}`, '', ...(lines.length ? lines : ['None.']), ''].join('\n');
}

export function renderScopeAudit(yamlText: string, sourceDir = xmlDir): string {
  const graph = buildGraph(loadDictionary(sourceDir), toPersister(parseReturn(yamlText)));
  const facts = loadSourceFacts(sourceDir);
  const dependencies = dependencyIndex(graph, facts);
  const reachable = dependencyClosure(dependencies, '/totalTax');
  const closure = [...facts.values()].filter(({ path }) => reachable.has(path));
  const dependedOn = new Set<string>();
  for (const [path, edges] of dependencies) {
    for (const dependency of edges) {
      if (dependency !== path) dependedOn.add(dependency);
    }
  }
  const secondary = closure.flatMap((fact) => {
    const paths = [fact.path, ...(dependencies.get(fact.path) ?? [])];
    return paths.some((path) => path.startsWith('/secondaryFiler'))
      ? [`\`${fact.path}\`. ${location(fact)}`]
      : [];
  });

  const results = ['/agi', '/taxableIncome', '/totalTax', '/totalPayments', '/balanceDue'].map((path) => {
    const fact = readFact(graph, path);
    return `- \`${path}\` ${fact.complete ? `= ${fact.value} (complete)` : 'incomplete'}`;
  });
  const { fired, unresolved, clear } = evaluateKnockouts(graph);
  function knockoutEntry(check: (typeof fired)[number]): string {
    const fact = facts.get(check.path)!;
    return `\`${check.instancePath}\`${check.firesWhen ? '' : ' (fires when false)'}. ${location(fact)}`;
  }
  const stubs = [...facts.values()].flatMap((fact) => {
    const value = literalValue(fact.xml.Derived);
    return value === undefined ? [] : [{ path: fact.path, entry: `\`${fact.path}\` = \`${value}\`. ${location(fact)}` }];
  });

  const incompleteByFile = new Map<string, string[]>();
  for (const fact of closure) {
    const instances = concretePaths(graph, fact.path) ?? [];
    const missing = instances.filter((path) => {
      const { complete, results } = readVector(graph, path);
      return !complete || results.some((result) => !result.complete);
    });
    if (missing.length === 0) continue;
    const paths = incompleteByFile.get(fact.file) ?? [];
    const itemCount = fact.path.includes('/*') ? ` (${missing.length}/${instances.length} items)` : '';
    paths.push(`\`${fact.path}\`${itemCount}`);
    incompleteByFile.set(fact.file, paths);
  }
  const incomplete = [...incompleteByFile].flatMap(([file, paths]) => {
    const lines = [`### ${location({ file })}`, ''];
    for (let start = 0; start < paths.length; start += 4) {
      lines.push(`- ${paths.slice(start, start + 4).join(', ')}`);
    }
    return [...lines, ''];
  });
  const precision = closure.map((fact) => ({ fact, ...precisionSites(graph, fact) }));
  const products = precision.filter(({ product }) => product)
    .map(({ fact }) => `- \`${fact.path}\`. ${location(fact)}`);
  const sums = precision.filter(({ sums }) => sums.length > 0)
    .map(({ fact, sums }) => `- \`${fact.path}\` (${sums.join(', ')}). ${location(fact)}`);
  const scope = [...facts.values()].flatMap((fact) => {
    const description = (fact.xml.Description ?? '').replace(/\s+/g, ' ');
    const match = description.match(/\b(?:out of scope|not supported)\b/i);
    return match ? [`- \`${fact.path}\` (${match[0]}). ${location(fact)}`] : [];
  });

  return [
    '# M1 scope audit',
    '',
    'This report evaluates a synthetic TY2024 W-2 return. The static dependency closure includes alternate formula branches. Collection member completeness is checked for items present on this return.',
    '',
    section('Key results', results),
    section('Knockouts and submission blocks', [
      '### Fired', '',
      ...(fired.length ? fired.map((check) => `- ${knockoutEntry(check)}`) : ['None.']),
      '', `### Unresolved (${unresolved.length})`, '',
      ...(unresolved.length ? groupedBullets(unresolved.map(knockoutEntry), 2) : ['None.']),
      '', `### Clear (${clear})`,
    ]),
    section('Secondary filer references in the total-tax closure', groupedBullets(secondary, 2)),
    section('Stubs', [
      'Single-literal formulas in the total-tax dependency closure, including fixed tax parameters.',
      '',
      ...groupedBullets(stubs.filter(({ path }) => reachable.has(path)).map(({ entry }) => entry), 2),
    ]),
    section('Dead stubs', [
      'No other fact depends on these single-literal formulas. Replacing them alone does not change other graph results.',
      '',
      ...groupedBullets(stubs.filter(({ path }) => !dependedOn.has(path)).map(({ entry }) => entry), 2),
    ]),
    section('Incomplete facts in the total-tax closure', incomplete),
    section('Rational multiplied into Dollar', products),
    section('Add and Subtract mixing Rational and Dollar', [
      'These operations convert Rational to Dollar through Float. [Add.scala](../../direct-file/fact-graph-scala/shared/src/main/scala/gov/irs/factgraph/compnodes/Add.scala#L167), [Subtract.scala](../../direct-file/fact-graph-scala/shared/src/main/scala/gov/irs/factgraph/compnodes/Subtract.scala#L177)',
      '',
      ...(sums.length ? sums : ['None.']),
    ]),
    section('Descriptions that flag unsupported scope', scope),
  ].join('\n');
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const [, , file, ...rest] = process.argv;
    if (!file || rest.length) throw new Error('Usage: tsx scripts/scope-audit.ts <return.yaml>');
    process.stdout.write(renderScopeAudit(readFileSync(file, 'utf8')));
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}
