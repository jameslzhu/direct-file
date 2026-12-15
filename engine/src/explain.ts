import { getFactDependencies } from './dictionary.js';
import { readFact } from './graph.js';
import type { FactGraph } from './graph.js';
import { sfg } from './scalajs.js';
import type { ConcretePath } from './scalajs.js';

export const maxExplainDepth = 30;

export interface ExplainNode {
  path: string;
  value?: string;
  complete: boolean;
  children: ExplainNode[];
  repeated?: true;
}

function expandDependencies(graph: FactGraph, path: string): string[] {
  const parts = path.split('/');
  const wildcard = parts.indexOf('*');
  if (wildcard === -1) return [path];

  const collectionPath = parts.slice(0, wildcard).join('/');
  const collection = graph.get(collectionPath as ConcretePath);
  if (!collection.complete) return [collectionPath];

  const ids = sfg.convertCollectionToArray(collection.get);
  if (ids.length === 0) return [collectionPath];
  const tail = parts.slice(wildcard + 1);
  return ids.flatMap((id) => expandDependencies(graph, [collectionPath, `#${id}`, ...tail].join('/')));
}

export function explain(graph: FactGraph, path: string, maxDepth = 3): ExplainNode {
  if (!Number.isSafeInteger(maxDepth) || maxDepth < 0) {
    throw new Error('Expected depth to be a nonnegative integer');
  }

  if (maxDepth > maxExplainDepth) throw new Error(`Maximum explain depth is ${maxExplainDepth}`);

  const dictionary = graph.getDictionary();
  const seen = new Set<string>();
  function visit(path: string, remainingDepth: number): ExplainNode {
    // Resolve the native path so relative dependencies follow aliases to their collection item.
    const canonicalPath = String(graph.getFact(path as ConcretePath)?.path ?? path);
    const node: ExplainNode = { path, ...readFact(graph, path), children: [] };
    if (seen.has(canonicalPath)) return { ...node, repeated: true };
    seen.add(canonicalPath);
    if (remainingDepth === 0) return node;

    const abstractPath = canonicalPath.replace(/\/(#[^/]+|\?)(?=\/|$)/g, '/*');
    const concrete = canonicalPath.split('/');
    const dependencies = getFactDependencies(dictionary, abstractPath) ?? [];
    const expanded = dependencies.flatMap((dependency) => {
      const path = dependency.split('/').map((part, index) => part === ':member' ? concrete[index] : part);
      return expandDependencies(graph, path.join('/'));
    });

    node.children = [...new Set(expanded)].map((child) => visit(child, remainingDepth - 1));
    return node;
  }

  return visit(path, maxDepth);
}
