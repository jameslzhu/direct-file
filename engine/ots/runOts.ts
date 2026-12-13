import { spawnSync } from 'node:child_process';
import { accessSync, closeSync, constants, mkdirSync, mkdtempSync, openSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { ReturnInput } from '../src/input/schema.js';
import { otsValue, parseOts } from './parseOts.js';
import type { OtsLines } from './parseOts.js';
import { toOts1040, toOts2210, toOts8889, toOts8959, toOts8960, toOts8995 } from './toOts.js';

const binaries = {
  US_1040: 'taxsolve_US_1040_2025',
  Form_8959: 'taxsolve_f8959_2025',
  Form_8960: 'taxsolve_f8960_2025',
  Form_8995: 'taxsolve_f8995_2025',
  HSA_Form_8889: 'taxsolve_HSA_f8889',
  Form_2210: 'taxsolve_f2210_2025',
} as const;

export type OtsForm = keyof typeof binaries;
export type OtsResults = Partial<Record<OtsForm, OtsLines>>;

export function otsUnavailable(binDir = process.env.OTS_BIN_DIR): string | undefined {
  if (!binDir) return 'OTS_BIN_DIR is unset';
  const missing = Object.values(binaries).filter((binary) => {
    const path = join(binDir, binary);
    try {
      accessSync(path, constants.X_OK);
      return !statSync(path).isFile();
    } catch {
      return true;
    }
  });
  if (missing.length) return `OTS_BIN_DIR is missing executable solvers: ${missing.join(', ')}`;
}

const scratchRoot = fileURLToPath(new URL('../.ots-tmp/', import.meta.url));

export function runOts(input: ReturnInput, read: (path: string) => number): OtsResults {
  const unavailable = otsUnavailable();
  if (unavailable) throw new Error(unavailable);
  const binDir = resolve(process.env.OTS_BIN_DIR!);
  mkdirSync(scratchRoot, { recursive: true });
  const workdir = mkdtempSync(join(scratchRoot, 'run-'));

  function run(form: OtsForm, contents: string, name: string = form): OtsLines {
    writeFileSync(join(workdir, `${name}.txt`), contents);
    const logPath = join(workdir, `${name}.log`);
    const logFd = openSync(logPath, 'w');
    const { status, error, signal } = (() => {
      try {
        return spawnSync(join(binDir, binaries[form]), [`${name}.txt`], {
          cwd: workdir, stdio: ['ignore', logFd, logFd], timeout: 30_000,
        });
      } finally {
        closeSync(logFd);
      }
    })();
    if (error || status !== 0) {
      throw new Error(`OTS ${form} failed (${error?.message ?? signal ?? status}): ${readFileSync(logPath, 'utf8').trim().slice(-2000)}`);
    }
    const output = readFileSync(join(workdir, `${name}_out.txt`), 'utf8');
    const solverError = /^\s*(?:[\w ]+ )?ERROR\d*:/im.exec(output);
    if (solverError) {
      const line = output.slice(solverError.index).trimStart().split('\n')[0];
      throw new Error(`OTS ${form} reported ${line}`);
    }
    return parseOts(output);
  }

  try {
    let preliminaryName = 'preliminary-1040';
    let preliminary = run('US_1040', toOts1040(input, read), preliminaryName);
    const medicare = run('Form_8959', toOts8959(input));
    const hsaInput = toOts8889(input);
    const hsa = hsaInput === undefined ? undefined : run('HSA_Form_8889', hsaInput);
    const hsaDeduction = hsa ? otsValue(hsa, 'L13') : 0;
    if (hsaDeduction) {
      // NIIT and 8995 use AGI after the HSA adjustment, including any effect on Schedule A.
      preliminaryName = 'adjusted-1040';
      preliminary = run('US_1040', toOts1040(input, read, { hsaDeduction }), preliminaryName);
    }
    const niit = run('Form_8960', toOts8960(preliminary, read));
    const qbi = run('Form_8995', toOts8995(input, preliminary, `${preliminaryName}_out.txt`));
    const federal = run('US_1040', toOts1040(input, read, {
      hsaDeduction,
      medicareTax: otsValue(medicare, 'L18'),
      medicareWithholding: otsValue(medicare, 'L24'),
      niit: otsValue(niit, 'L17'),
      qbiDeduction: otsValue(qbi, 'L15'),
    }));
    const penaltyInput = toOts2210(input, federal);
    const results: OtsResults = {
      US_1040: federal, Form_8959: medicare, Form_8960: niit, Form_8995: qbi,
    };
    if (hsa) results.HSA_Form_8889 = hsa;
    if (penaltyInput !== undefined) results.Form_2210 = run('Form_2210', penaltyInput);
    return results;
  } finally {
    rmSync(workdir, { recursive: true, force: true });
  }
}
