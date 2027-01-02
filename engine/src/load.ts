import { loadDictionary } from './dictionary.js';
import type { FactDictionary } from './dictionary.js';
import { buildGraph, readFact } from './graph.js';
import type { FactGraph } from './graph.js';
import { parseReturn } from './input/schema.js';
import type { ReturnInput } from './input/schema.js';
import { toPersister } from './input/toPersister.js';
import { checkScope } from './scope.js';

// YAML text to a checked graph. parseReturn checks the YAML alone, buildGraph checks
// the facts' structure, and checkScope rejects returns the engine cannot compute.
export function loadReturn(yamlText: string, dictionary?: FactDictionary): { input: ReturnInput; graph: FactGraph } {
  const input = parseReturn(yamlText);
  const graph = buildGraph(dictionary ?? loadDictionary({ taxYear: input.taxYear }), toPersister(input));
  const graphYear = readFact(graph, '/taxYear');
  if (!graphYear.complete || Number(graphYear.value) !== input.taxYear) {
    const actual = graphYear.complete ? graphYear.value : 'missing';
    throw new Error(`Tax dictionary /taxYear is ${actual}; the return requires TY${input.taxYear}`);
  }
  checkScope(graph);
  return { input, graph };
}
