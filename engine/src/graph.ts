import { getFactWritableTypes, getKnockoutChecks } from './dictionary.js';
import { sfg } from './scalajs.js';
import type { ConcretePath, FactDictionary, FactGraph } from './scalajs.js';

export type { FactGraph } from './scalajs.js';

export function buildGraph(dictionary: FactDictionary, persisterFacts: Record<string, unknown>): FactGraph {
  const writableTypes = getFactWritableTypes(dictionary);
  if (!writableTypes) throw new Error('Missing writable-type map for fact dictionary');
  for (const path of Object.keys(persisterFacts)) {
    if (path.includes('*')) {
      throw new Error(`Expected a concrete fact path, got '${path}'`);
    }
    // The native persister uses this field to track its JSON migrations.
    if (path === '/meta/migrationsApplied') continue;

    const abstractPath = path.replace(/\/#[a-f0-9-]+(?=\/|$)/gi, '/*');
    const writableType = writableTypes.get(abstractPath);
    if (writableType === undefined) {
      throw new Error(`Unknown fact path '${path}'`);
    }
    if (writableType === null) {
      throw new Error(`Non-writable fact path '${path}'`);
    }
  }

  const persister = sfg.JSPersister.create(JSON.stringify(persisterFacts));
  const graph = sfg.GraphFactory.apply(dictionary, persister);
  const issues = graph.checkPersister();
  if (issues.length > 0) {
    throw new Error(issues.map(({ path, message }) => `${message}: '${path}'`).join('\n'));
  }

  return graph;
}

export function readFact(graph: FactGraph, path: string): { complete: true; value: string } | { complete: false } {
  const result = graph.get(path as ConcretePath);
  return result.complete ? { complete: true, value: String(result.get) } : { complete: false };
}

export function validateScheduleAScope(graph: FactGraph): void {
  const checks = {
    '/scheduleAMortgageLimitExceeded': 'Mortgage interest with acquisition debt above the limit requires the Publication 936 worksheet and is not supported',
    '/scheduleACashCharityLimitExceeded': 'Cash charitable contributions exceeding 60% of AGI are not supported',
  };
  for (const [path, message] of Object.entries(checks)) {
    const check = readFact(graph, path);
    if (!check.complete) throw new Error(`Incomplete Schedule A scope check: ${path}`);
    if (check.value === 'true') throw new Error(message);
  }
}

type NativeResult = ReturnType<FactGraph['get']>;
interface NativeVector {
  complete__Z(): boolean;
  toList__sci_List(): unknown;
}

export function readVector(graph: FactGraph, path: string) {
  // getVect is exported. Its MaybeVector return value exposes these methods in DF's bundle.
  const vector = (graph as FactGraph & { getVect(path: string): NativeVector }).getVect(path);
  return {
    complete: vector.complete__Z(),
    results: sfg.scalaListToJsArray(vector.toList__sci_List()) as NativeResult[],
  };
}

// Undefined means the collection's membership is incomplete. An empty array means it has no items.
export function concretePaths(graph: FactGraph, path: string): string[] | undefined {
  const wildcard = path.indexOf('/*');
  if (wildcard === -1) return [path];
  const collectionPath = path.slice(0, wildcard);
  const collection = graph.get(collectionPath as ConcretePath);
  if (!collection.complete) return undefined;
  return sfg.convertCollectionToArray(collection.get).map((id) =>
    `${collectionPath}/#${id}${path.slice(wildcard + 2)}`
  );
}

export function evaluateKnockouts(graph: FactGraph) {
  const fired = [];
  const unresolved = [];
  let clear = 0;
  for (const check of getKnockoutChecks(graph.getDictionary())) {
    // Names can also identify supporting facts that return a collection item.
    const typePath = check.path.replace(/\/\*(?=\/|$)/g, '/?') as ConcretePath;
    const value = graph.getFact(typePath)?.value as { $classData?: { name: string } } | undefined;
    if (!check.blockSubmission && value?.$classData && !value.$classData.name.endsWith('.BooleanNode')) continue;

    const paths = concretePaths(graph, check.path);
    if (paths === undefined) {
      unresolved.push({ ...check, instancePath: check.path });
      continue;
    }
    for (const instancePath of paths) {
      const { complete, results } = readVector(graph, instancePath);
      const entry = { ...check, instancePath };
      if (results.some((result) => result.complete && result.get === check.firesWhen)) {
        fired.push(entry);
      } else if (!complete || results.some((result) => !result.complete)) {
        unresolved.push(entry);
      } else if (results.some((result) => result.complete && result.get === !check.firesWhen)) {
        clear++;
      }
    }
  }
  return { fired, unresolved, clear };
}
