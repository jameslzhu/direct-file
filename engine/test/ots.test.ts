import { spawnSync } from 'node:child_process';
import { closeSync, mkdtempSync, openSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';
import { compareOts } from '../ots/compare.js';
import { otsValue, parseOts } from '../ots/parseOts.js';
import { otsUnavailable } from '../ots/runOts.js';
import { runCli } from '../src/cli.js';

it('parses numeric line labels from a synthetic 1040 output excerpt', () => {
  const sample = new URL('../fixtures/ots/01-baseline-60k_1040_out.txt', import.meta.url);
  const lines = parseOts(readFileSync(sample, 'utf8'));
  expect(otsValue(lines, 'L1a')).toBe(60000);
  expect(otsValue(lines, 'L2b')).toBe(0);
  expect(otsValue(lines, 'L24')).toBe(5075);
  expect(otsValue(lines, 'L34')).toBe(1925);
  expect(lines.get('S3_6e')).toEqual([0, 0]);
  expect(lines.has('L1h_type')).toBe(false);
  expect(lines.has('Your1stName')).toBe(false);
});

it('reads signed amounts and Form 2210 installment output', () => {
  const lines = parseOts(' D7 = -1,234.50  Net short-term loss\r\nSecA_17a 125.50\nL19 0.00\n');
  expect([...lines]).toEqual([['D7', [-1234.5]], ['SecA_17a', [125.5]], ['L19', [0]]]);
});

it('applies per-line tolerance and flags missing required OTS lines', () => {
  const results = { Form_2210: parseOts('L4 = 10001.00\nL5 = 9000.02\n') };
  const engine: Record<string, number> = { '/form2210Line4': 10000, '/form2210Line5': 9000, '/form2210Line6': 0 };
  const { mapped } = compareOts(results, (path) => engine[path]);
  expect(mapped.find(({ line }) => line === 'L4')?.matches).toBe(true);
  expect(mapped.find(({ line }) => line === 'L5')?.matches).toBe(false);
  expect(mapped.find(({ line }) => line === 'L6')?.matches).toBe(false);
});

const skipReason = otsUnavailable();
if (skipReason) console.info(`Skipping ots-diff integration tests: ${skipReason}`);

it.skipIf(Boolean(skipReason))(`compares the TY2025 60k baseline through ots-diff${skipReason ? ` (skipped: ${skipReason})` : ''}`, () => {
  const engineDir = fileURLToPath(new URL('../', import.meta.url));
  const scratch = mkdtempSync(join(tmpdir(), 'ots-diff-test-'));
  const logPath = join(scratch, 'cli.log');
  try {
    const fd = openSync(logPath, 'w');
    let result;
    try {
      result = spawnSync(process.execPath, [
        '--import', 'tsx', 'src/cli.ts', 'ots-diff', 'fixtures/ots/01-baseline-60k.yaml',
      ], { cwd: engineDir, stdio: ['ignore', fd, fd], timeout: 30_000 });
    } finally {
      closeSync(fd);
    }
    const output = readFileSync(logPath, 'utf8');
    expect(result.error).toBeUndefined();
    expect(result.status, output).toBe(0);
    expect(output).toContain('US_1040\tL24\t/totalTax\t5075.00\t5075.00\t1.00\tmatch');
    expect(output).toContain('US_1040\tL34\t/overpayment\t1925.00\t1925.00\t1.00\tmatch');
    expect(output).toMatch(/[1-9]\d* matched, 0 mismatched, [1-9]\d* unmapped/);
    expect(output).toContain('Unmapped OTS lines');
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}, 35_000);

it.skipIf(Boolean(skipReason))('reproduces the audited mismatch counts for all 12 scenarios', () => {
  const fixtureDir = fileURLToPath(new URL('../fixtures/ots/', import.meta.url));
  const audit = readFileSync(new URL('../../docs/audits/m14-ots-diff.md', import.meta.url), 'utf8');
  const scenarios = readdirSync(fixtureDir).filter((name) => name.endsWith('.yaml')).sort();
  const auditedCounts = [...audit.matchAll(/^\| `([^\n`]+\.yaml)` \| \d+ \| (\d+) \| \d+ \|$/gm)];
  expect(scenarios).toHaveLength(12);
  expect(auditedCounts.map(([, name]) => name)).toEqual(scenarios);

  for (const [, scenario, count] of auditedCounts) {
    const expected = Number(count);
    const output: string[] = [];
    const status = runCli(['ots-diff', join(fixtureDir, scenario)], (line) => output.push(line));
    const mismatches = output.filter((line) => line.endsWith('\tmismatch'));
    expect(mismatches, `${scenario}\n${mismatches.join('\n')}`).toHaveLength(expected);
    expect(status, scenario).toBe(expected ? 1 : 0);
  }
}, 60_000);
