import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it } from 'vitest';
import scenario from '../../direct-file/df-client/df-client-app/src/test/scenarioTests/jsonScenarios/ats-1.json';
import { runCli } from '../src/cli.js';
import { loadDictionary } from '../src/dictionary.js';
import { buildGraph, readFact } from '../src/graph.js';
import { sfg } from '../src/scalajs.js';
import type { FactGraph } from '../src/scalajs.js';

const dictionary = loadDictionary();

const fixturePath = fileURLToPath(new URL('../fixtures/synthetic/single-w2-60k-ty2026.yaml', import.meta.url));
const scenarioPath = fileURLToPath(new URL(
  '../../direct-file/df-client/df-client-app/src/test/scenarioTests/jsonScenarios/ats-1.json',
  import.meta.url,
));

describe('ATS-1 scenario', () => {
  let graph: FactGraph;

  beforeAll(() => {
    graph = buildGraph(dictionary, scenario.facts);
  });

  it.each([
    ['/agi', '39674.00'],
    ['/totalIncome', '39674.00'],
    ['/standardOrItemizedDeductions', '14600.00'],
  ])('reads %s as %s', (path, value) => {
    expect(readFact(graph, path)).toEqual({ complete: true, value });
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
