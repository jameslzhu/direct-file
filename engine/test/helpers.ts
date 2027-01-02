import { expect } from 'vitest';
import { loadDictionary } from '../src/dictionary.js';
import type { FactDictionary } from '../src/dictionary.js';
import { buildGraph, readFact } from '../src/graph.js';
import type { FactGraph } from '../src/graph.js';
import { parseReturn } from '../src/input/schema.js';
import { toPersister } from '../src/input/toPersister.js';
import { loadReturn } from '../src/load.js';
import type { TaxYear } from '../src/taxYear.js';

// Loads and scope-checks return YAML, using the dictionary for the return's own tax year.
export function graphFor(yaml: string, dictionary?: FactDictionary): FactGraph {
  const taxYear = Number(/^taxYear: (\d{4})$/m.exec(yaml)?.[1]) as TaxYear;
  return loadReturn(yaml, dictionary ?? loadDictionary({ taxYear })).graph;
}

// Evaluates individual formulas in cases outside the checked return's scope.
export function graphForFormulas(yaml: string): FactGraph {
  const input = parseReturn(yaml);
  return buildGraph(loadDictionary({ taxYear: input.taxYear }), toPersister(input));
}

// Asserts that each fact is complete with the given value. Numbers compare as
// dollars to the cent; other values compare as strings. A key starting with '/'
// is a full path, any other key gets `prefix`. Given YAML, builds the graph first.
export function expectFacts(
  target: FactGraph | string,
  facts: Record<string, number | boolean | string>,
  prefix = '/',
): FactGraph {
  const graph = typeof target === 'string' ? graphFor(target) : target;
  for (const [name, expected] of Object.entries(facts)) {
    const path = name.startsWith('/') ? name : prefix + name;
    expect(readFact(graph, path), path).toEqual({
      complete: true,
      value: typeof expected === 'number' ? expected.toFixed(2) : String(expected),
    });
  }
  return graph;
}
