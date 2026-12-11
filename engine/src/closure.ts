import { posix } from 'node:path';
import { getFactDependencies, loadDictionary } from './dictionary.js';
import type { FactDictionary } from './dictionary.js';
import { buildGraph } from './graph.js';
import type { ConcretePath } from './scalajs.js';

export function dependencyClosure(xmlDir: string, roots: string[]): Set<string> {
  return factDependencyClosure(loadDictionary({ xmlDir }), roots);
}

export function factDependencyClosure(dictionary: FactDictionary, roots: string[]): Set<string> {
  const graph = buildGraph(dictionary, {});
  const seen = new Set<string>();
  const closure = new Set<string>();

  function visit(path: string): void {
    if (seen.has(path)) return;
    seen.add(path);
    const dependencies = getFactDependencies(dictionary, path);
    if (dependencies !== undefined) {
      closure.add(path);
      // Module attributes name the source file. DF resolves paths in one global namespace.
      for (const dependency of dependencies) {
        visit(dependency.replace(/\/:member(?=\/|$)/g, '/*'));
      }
      return;
    }
    const parent = posix.dirname(path);
    if (parent !== path) visit(parent);
    // The unknown member selector lets the graph resolve aliases even for empty collections.
    const graphPath = path.replace(/\/\*(?=\/|$)/g, '/?');
    const canonical = graph.getFact(graphPath as ConcretePath)?.path;
    if (canonical) visit(String(canonical).replace(/\/(#[^/]+|\?)(?=\/|$)/g, '/*'));
  }

  roots.forEach(visit);
  return closure;
}
