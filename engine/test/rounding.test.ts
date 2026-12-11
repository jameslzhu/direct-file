import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { loadDictionary } from '../src/dictionary.js';
import { buildGraph, readFact } from '../src/graph.js';
import { parseReturn } from '../src/input/schema.js';
import { toPersister } from '../src/input/toPersister.js';

it('rounds combined W-2 box 1 wages and box 2 withholding once', () => {
  const fixture = new URL('../fixtures/synthetic/single-w2-60k-ty2026.yaml', import.meta.url);
  const input = parseReturn(readFileSync(fixture, 'utf8'));
  const w2 = { ...input.w2s[0], wages: 50_000.50, federalWithholding: 5_000.50 };
  const graph = buildGraph(loadDictionary({ taxYear: input.taxYear }), toPersister({ ...input, w2s: [w2, w2] }));

  for (const path of ['/wages', '/employerIncomeSubtotal', '/agi']) {
    expect(readFact(graph, path)).toEqual({ complete: true, value: '100001.00' });
  }
  expect(readFact(graph, '/formW2Withholding')).toEqual({ complete: true, value: '10001.00' });
});
