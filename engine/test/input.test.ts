import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it } from 'vitest';
import { runCli } from '../src/cli.js';
import { loadDictionary } from '../src/dictionary.js';
import { buildGraph, readFact } from '../src/graph.js';
import type { FactGraph } from '../src/graph.js';
import { answerDefaults, parseReturn } from '../src/input/schema.js';
import { toPersister } from '../src/input/toPersister.js';

const fixturePath = fileURLToPath(new URL('../fixtures/synthetic/single-w2-60k.yaml', import.meta.url));

describe('YAML return input', () => {
  const yaml = () => readFileSync(fixturePath, 'utf8');
  let graph: FactGraph;

  beforeAll(() => {
    graph = buildGraph(loadDictionary(), toPersister(parseReturn(yaml())));
  });

  it.each([
    ['/agi', '60000.00'],
    ['/taxableIncome', '45400.00'],
    ['/roundedTaxableIncome', '45425.00'],
    ['/tentativeTaxFromTaxableIncome', '5219.00'],
    ['/totalTax', '5219.00'],
  ])('evaluates %s as %s for the 2024 single-filer return', (path, value) => {
    expect(readFact(graph, path)).toEqual({ complete: true, value });
  });

  it('names a missing required W-2 box', () => {
    expect(() => parseReturn(yaml().replace(/^ +wages:.*\n/m, ''))).toThrow('w2s[0].wages');
  });

  it.each(['"60,000"', '60000.123'])('rejects wages of %s', (amount) => {
    expect(() => parseReturn(yaml().replace('wages: 60000', `wages: ${amount}`))).toThrow('w2s[0].wages');
  });

  it('requires the itemizing election to be a YAML boolean', () => {
    expect(() => parseReturn(yaml() + 'electToItemize: "true"\n')).toThrow('electToItemize must be a boolean');
  });

  it('preserves cents in the persister dollar wrapper', () => {
    const facts = toPersister(parseReturn(yaml().replace('wages: 60000', 'wages: 60000.56')));
    const wages = Object.entries(facts).find(([path]) => path.endsWith('/writableWages'));
    expect(wages?.[1]).toEqual(expect.objectContaining({ item: '60000.56' }));
  });

  it('persists both filer items and emits deterministic JSON', () => {
    const write = () => {
      const lines: string[] = [];
      runCli(['persist', fixturePath], (line) => lines.push(line), () => {});
      return lines.join('\n');
    };
    const first = write();

    const { facts } = JSON.parse(first);
    const filerIds = facts['/filers'].item.items;
    expect(filerIds).toHaveLength(2);
    const [primary, secondary] = filerIds.map((id: string) => `/filers/#${id}`);
    expect(facts[`${primary}/isPrimaryFiler`].item).toBe(true);
    expect(facts[`${primary}/dateOfBirth`].item).toEqual({ date: '1990-01-01' });
    expect(facts[`${primary}/tin`].item).toEqual({ area: '123', group: '45', serial: '6789' });
    expect(Object.keys(facts).filter((path) => path.startsWith(`${secondary}/`))).toEqual([
      `${secondary}/isPrimaryFiler`,
    ]);
    expect(facts[`${secondary}/isPrimaryFiler`].item).toBe(false);
    expect(write()).toBe(first);
  });

  it('takes YAML in both graph CLI commands', () => {
    const lines: string[] = [];
    const writeLine = (line: string) => lines.push(line);
    runCli(['eval', fixturePath, '/primaryFilerWages'], writeLine, () => {});
    runCli(['explain', fixturePath, '/filingStatus', '--depth', '0'], writeLine, () => {});

    expect(lines).toEqual(['/primaryFilerWages\t60000.00', '/filingStatus\tsingle']);
  });
  it('F1 Strict YAML keys', () => {
    for (const [input, path] of [
      [yaml() + 'interest: []\n', 'interest'],
      [yaml().replace('filer:\n', 'filer:\n  isBlind: true\n'), 'filer.isBlind'],
      [yaml() + '    unknownBox: 1\n', 'w2s[0].unknownBox'],
      [yaml() + 'answers: { unknownAnswer: false }\n', 'answers.unknownAnswer'],
    ]) {
      expect(() => parseReturn(input)).toThrow(`Unknown field '${path}'`);
    }
  });

  it('F2 Explicit answers', () => {
    for (const name of ['hasForm1099Gs', 'hasSocialSecurityReports', 'hasFamilyAndHousehold']) {
      expect(() => parseReturn(yaml() + `answers: { ${name}: true }\n`))
        .toThrow(`answers.${name}: true is not supported yet`);
    }
    expect(() => parseReturn(yaml() + 'answers: { hasInterestReports: true }\n'))
      .toThrow('answers.hasInterestReports must match');
    const directory = mkdtempSync(join(tmpdir(), 'engine-answers-'));
    try {
      const inputPath = join(directory, 'input.yaml');
      writeFileSync(inputPath, yaml() + 'answers: { isBlind: true, hasInterestReports: false }\n');
      const assumed = ['Assumed answers:', ...Object.entries(answerDefaults)
        .filter(([name]) => name !== 'isBlind' && name !== 'hasInterestReports')
        .map(([name, value]) => `  ${name}: ${value}`)];
      for (const args of [
        ['eval', inputPath, '/standardDeduction', '/totalTax'],
        ['explain', inputPath, '/standardDeduction', '--depth', '0'],
        ['persist', inputPath],
      ]) {
        const out: string[] = [];
        const err: string[] = [];
        runCli(args, (line) => out.push(line), (line) => err.push(line));
        expect(err.filter((line) => line === 'Assumed answers:' || line.startsWith('  '))).toEqual(assumed);
        if (args[0] === 'eval') expect(out).toEqual(['/standardDeduction\t16550.00', '/totalTax\t4985.00']);
      }
      const claimed = buildGraph(graph.getDictionary(), toPersister(parseReturn(yaml() + 'answers: { canBeClaimed: true }\n')));
      expect(readFact(claimed, '/primaryFiler/canBeClaimed')).toEqual({ complete: true, value: 'true' });
      expect(readFact(claimed, '/totalTax')).toEqual({ complete: false });
    } finally {
      rmSync(directory, { recursive: true });
    }
  }, 10_000);

  it('F8 Amounts', () => {
    const withWages = (value: string) => yaml().replace('wages: 60000', `wages: ${value}`);
    for (const value of ['0xea60', '0o165140', '6e4', '6.0e4', '100000000000.01', '60000.000', '+60000']) {
      expect(() => parseReturn(withWages(value))).toThrow('w2s[0].wages');
    }
    expect(parseReturn(withWages('100000000000.00')).w2s[0].wages).toBe(100_000_000_000);
    expect(parseReturn(withWages('60000.50')).w2s[0].wages).toBe(60000.50);
  });
});
