import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import scenario from '../../direct-file/df-client/df-client-app/src/test/scenarioTests/jsonScenarios/ats-1.json';
import { runCli } from '../src/cli.js';
import { loadDictionary } from '../src/dictionary.js';
import { explain } from '../src/explain.js';
import type { ExplainNode } from '../src/explain.js';
import { buildGraph, readFact } from '../src/graph.js';

const fixturePath = fileURLToPath(new URL('../fixtures/synthetic/single-w2-60k.yaml', import.meta.url));
const graph = buildGraph(loadDictionary(), scenario.facts);

describe('explain', () => {
  it('shows the immediate inputs to taxable income with their graph values', () => {
    const tree = explain(graph, '/taxableIncome', 1);

    for (const path of ['/agi', '/totalDeductions']) {
      expect(tree.children).toContainEqual({ path, ...readFact(graph, path), children: [] });
    }
  });

  it('reports the completion and value of every node within the depth limit', () => {
    function check(node: ExplainNode, remainingDepth: number): void {
      expect({ complete: node.complete, ...(node.complete && { value: node.value }) })
        .toEqual(readFact(graph, node.path));
      if (remainingDepth === 0) expect(node.children).toEqual([]);
      for (const child of node.children) check(child, remainingDepth - 1);
    }

    check(explain(graph, '/taxableIncome', 3), 3);
    expect(explain(graph, '/achPaymentDate', 0)).toEqual({
      path: '/achPaymentDate', complete: false, children: [],
    });
  });

  it('keeps both members when a filer fact searches the whole filers collection', () => {
    const filers = scenario.facts['/filers'].item.items;
    const tree = explain(graph, `/filers/#${filers[0]}/isSecondaryFiler`, 1);

    expect(tree.children.map(({ path }) => path)).toEqual(expect.arrayContaining(
      filers.map((id) => `/filers/#${id}/isPrimaryFiler`),
    ));
  });
  it('F6 Explain subtree reuse and depth cap', () => {
    const lines: string[] = [];
    const start = performance.now();
    runCli(['explain', fixturePath, '/totalTax', '--depth', '20'], (line) => lines.push(line), () => {});
    expect(performance.now() - start).toBeLessThan(5000);
    expect(lines.length).toBeLessThan(5000);
    expect(lines[0]).toBe('/totalTax\t5219.00');

    const displayed = new Set<string>();
    let repeated = 0;
    for (const line of lines) {
      const [path] = line.trim().split('\t');
      if (line.endsWith(' (see above)')) {
        repeated++;
      } else {
        expect(displayed.has(path)).toBe(false);
        displayed.add(path);
      }
    }
    expect(repeated).toBeGreaterThan(0);
    expect(() => runCli(['explain', fixturePath, '/totalTax', '--depth', '31']))
      .toThrow('Maximum explain depth is 30');
  });

  it('F7 Explain CLI prints the static dependency note first', () => {
    const stderr: string[] = [];
    runCli(['explain', fixturePath, '/totalTax', '--depth', '0'], () => {}, (line) => stderr.push(line));
    expect(stderr.slice(0, 2)).toEqual([
      'Note: shows all static dependencies, including formula branches not taken.',
      'Assumed answers:',
    ]);
  });
});
