import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it } from 'vitest';
import scenario from '../../direct-file/df-client/df-client-app/src/test/scenarioTests/jsonScenarios/ats-1.json';
import { runCli } from '../src/cli.js';
import { getFactWritableTypes, loadDictionary } from '../src/dictionary.js';
import { buildGraph, readFact } from '../src/graph.js';
import { sfg } from '../src/scalajs.js';
import type { ConcretePath, FactGraph } from '../src/scalajs.js';

const dictionary = loadDictionary();

const fixturePath = fileURLToPath(new URL('../fixtures/synthetic/single-w2-60k-ty2026.yaml', import.meta.url));
const scenarioPath = fileURLToPath(new URL(
  '../../direct-file/df-client/df-client-app/src/test/scenarioTests/jsonScenarios/ats-1.json',
  import.meta.url,
));

function withDfTestDefaults(facts: Record<string, unknown>): Record<string, unknown> {
  const graph = buildGraph(dictionary, facts);
  const primaryFiler = '/primaryFiler' as ConcretePath;
  const email = '/email' as ConcretePath;
  if (graph.get(primaryFiler).complete && graph.get(email).complete) {
    return facts;
  }

  if (!graph.get(primaryFiler).complete) {
    for (const [path, writableType] of getFactWritableTypes(dictionary) ?? []) {
      if (writableType === 'Collection') {
        graph.set(path as ConcretePath, sfg.CollectionFactory([]));
      }
    }

    const primaryId = '00000000-0000-4000-8000-000000000001';
    const secondaryId = '00000000-0000-4000-8000-000000000002';
    graph.set('/filers' as ConcretePath, sfg.CollectionFactory([primaryId, secondaryId]));
    graph.save();
    graph.set(`/filers/#${primaryId}/isPrimaryFiler` as ConcretePath, true);
    graph.set(`/filers/#${secondaryId}/isPrimaryFiler` as ConcretePath, false);
    graph.save();
  }
  if (!graph.get(email).complete) {
    graph.set(email, sfg.EmailAddress('user.0000@example.com'));
    graph.save();
  }
  if (!graph.get(primaryFiler).complete) {
    graph.set('/primaryFiler/tin' as ConcretePath, sfg.TinFactory('123456789'));
    graph.save();
  }
  return JSON.parse(graph.toJSON());
}

describe('ATS-1 scenario', () => {
  let graph: FactGraph;

  beforeAll(() => {
    graph = buildGraph(dictionary, withDfTestDefaults(scenario.facts));
  });

  it.each([
    ['/agi', '39674.00'],
    ['/totalIncome', '39674.00'],
    ['/standardOrItemizedDeductions', '14600.00'],
  ])('reads %s as %s', (path, value) => {
    expect(readFact(graph, path)).toEqual({ complete: true, value });
  });

  it('reports /achPaymentDate as incomplete', () => {
    expect(readFact(graph, '/achPaymentDate')).toEqual({ complete: false });
  });

  it('can add the DF test defaults when the filer and email are absent', () => {
    const defaultedGraph = buildGraph(dictionary, withDfTestDefaults({}));

    expect(readFact(defaultedGraph, '/primaryFiler').complete).toBe(true);
    expect(readFact(defaultedGraph, '/email')).toEqual({ complete: true, value: 'user.0000@example.com' });
  });

  it.each([
    ['/noSuchFact', 'Unknown'],
    ['/agi', 'Non-writable'],
  ])('rejects a persister write to %s', (path, error) => {
    expect(() => buildGraph(dictionary, { ...scenario.facts, [path]: null }))
      .toThrow(new RegExp(`${error}.*${path}`));
  });

  it('prints complete and incomplete facts on separate TSV lines', () => {
    const lines: string[] = [];
    runCli(['eval', fixturePath, '/agi', '/achPaymentDate'], (line) => lines.push(line), () => {});

    expect(lines).toEqual(['/agi\t60000.00', '/achPaymentDate\tincomplete']);
  });

  it('rejects a persister JSON file as CLI input', () => {
    expect(() => runCli(['eval', scenarioPath, '/agi'], () => {}, () => {}))
      .toThrow("Unknown field 'facts'");
  });
  it('F5 buildGraph fails closed without writable types and rejects any asterisk', () => {
    const unregistered = sfg.FactDictionaryFactory.fromConfig(
      sfg.FactDictionaryConfig.create(new sfg.DigestMetaWrapper('2024').toNative(), []),
    );
    expect(() => buildGraph(unregistered, {})).toThrow('Missing writable-type map');
    for (const path of ['/formW2s/*/writableWages', '/formW2s/#abcd*/writableWages']) {
      expect(() => buildGraph(dictionary, { [path]: null })).toThrow(`Expected a concrete fact path, got '${path}'`);
    }
  });
});
