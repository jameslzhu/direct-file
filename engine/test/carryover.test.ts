import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse, stringify } from 'yaml';
import { runCli } from '../src/cli.js';
import { parseReturn } from '../src/input/schema.js';
import type { CarryoverFile, CharitableCarryover } from '../src/input/schema.js';

const base = parse(readFileSync(new URL('../fixtures/synthetic/single-w2-60k.yaml', import.meta.url), 'utf8'));
const gift = (amount: number, contributionYear = 2022): CharitableCarryover =>
  ({ category: 'capitalGain30', contributionYear, amount });
const floorWarning = 'Warning: unconfirmed behavior (T13): the 0.5% floor was applied to charitable carryovers; revisit when the 2026 Pub 526 is published';
const stock = {
  organization: 'Example Donor Fund', type: 'daf', description: 'Example shares',
  dateAcquired: '2020-11-15', dateGiven: '2026-11-15', fairMarketValue: 120000, basis: 20000, publiclyTraded: true,
};

function run(command: string, input: Record<string, unknown>, ...facts: string[]) {
  const directory = mkdtempSync(join(tmpdir(), 'engine-carryover-'));
  const path = join(directory, 'return.yaml');
  try {
    writeFileSync(path, stringify(input));
    const stdout: string[] = [];
    const stderr: string[] = [];
    runCli([command, path, ...facts], (line) => stdout.push(line), (line) => stderr.push(line));
    return { stdout, stderr };
  } finally {
    rmSync(directory, { recursive: true });
  }
}

function withWages(taxYear: number, wages: number) {
  return {
    ...base, taxYear,
    w2s: [{
      ...base.w2s[0], wages, socialSecurityWages: Math.min(wages, taxYear === 2026 ? 184500 : 168600),
      medicareWages: wages, medicareWithheld: Number((wages * 0.0145).toFixed(2)),
    }],
  };
}

function exportCarryover(input: Record<string, unknown>): CarryoverFile {
  return parse(run('carryover', input).stdout.join('\n'));
}

function charityReturn(charitable: CharitableCarryover[], realEstateTaxes = 3000) {
  return {
    ...withWages(2024, 24000), realEstateTaxes,
    charitableCash: [{ organization: 'Example Charity', amount: 6000, type: 'public' }],
    carryoverIn: { schemaVersion: 1, fromTaxYear: 2023, charitable },
  };
}

describe('carryover files', () => {
  it('C1 exports E1 and the capital loss worksheet and reads the file shape back', () => {
    // An $8,000 short-term loss reduces AGI by $3,000. Preserve E1's $300,000 AGI.
    // Wages of $303,000 add $27 of Additional Medicare Tax (0.9% × $3,000) to E1, yielding $34,589.
    const input = {
      ...withWages(2026, 303000), realEstateTaxes: 50000, charitableNoncash: [stock],
      otherSales: [{
        description: 'Losing shares', dateAcquired: '2026-01-02', dateSold: '2026-06-01',
        proceeds: 0, reportedBasis: 8000, term: 'short',
      }],
      afterTax401kBasisYearEnd: 1250.25,
    };
    const output = exportCarryover(input);
    expect(output).toEqual({
      schemaVersion: 1, fromTaxYear: 2026,
      capitalLoss: { shortTerm: 5000, longTerm: 0 }, charitable: [gift(31500, 2026)],
      priorYear: { tax: 34589, agi: 300000, returnStatus: 'filedFullYear' },
      afterTax401kBasis: 1250.25, iraBasisAdded: 0, notes: [],
    });
    expect(() => run('eval', { ...base, taxYear: 2027, carryoverIn: output }, '/agi'))
      .toThrow('Unsupported taxYear 2027');
    expect(() => run('eval', { ...base, taxYear: 2026, carryoverIn: output }, '/agi'))
      .toThrow('carryoverIn.fromTaxYear must be 2025');
    const synthetic = {
      ...withWages(2026, 130000),
      carryoverIn: { ...output, fromTaxYear: 2025, charitable: [gift(31500, 2025)] },
    };
    expect(run('eval', synthetic, '/scheduleDLine6').stderr).toContain(floorWarning);
    synthetic.carryoverIn.charitable = [];
    expect(run('eval', synthetic, '/scheduleDLine6', '/priorYearAgi', '/form2210Line8').stdout).toEqual([
      '/scheduleDLine6\t5000.00', '/priorYearAgi\t300000.00', '/form2210Line8\t38047.90',
    ]);
  });

  it('T13 applies the floor to a carryover and drops the floor amount when there is no AGI-limit excess', () => {
    const wages = withWages(2026, 300000);
    const input = {
      ...wages, realEstateTaxes: 20000,
      w2s: [{ ...wages.w2s[0], stateWithholding: 30000 }],
      carryoverIn: { schemaVersion: 1, fromTaxYear: 2025, charitable: [gift(31500, 2025)] },
    };
    const { stdout, stderr } = run('eval', input, '/scheduleALine15', '/totalTax');
    expect(stdout).toEqual(['/scheduleALine15\t30000.00', '/totalTax\t50828.00']);
    expect(stderr).toContain(floorWarning);
    const exported = run('carryover', input);
    expect(exported.stderr).toContain(floorWarning);
    expect(parse(exported.stdout.join('\n')).charitable).toEqual([]);
  });

  it('T13 preserves contribution years for floor amounts when current gifts exceed their AGI limit', () => {
    const input = {
      ...withWages(2026, 300000), realEstateTaxes: 20000,
      charitableNoncash: [{ ...stock, fairMarketValue: 60000, basis: 60000 }],
      carryoverIn: { schemaVersion: 1, fromTaxYear: 2025, charitable: [
        { category: 'cash60', amount: 10000, contributionYear: 2025 },
        { category: 'cash60', amount: 150000, contributionYear: 2021 },
      ] },
    };
    expect(run('eval', input, '/scheduleALine15').stdout).toEqual(['/scheduleALine15\t158500.00']);
    const exported = exportCarryover(input);
    // The other50 gift exceeds its limit by $60,000. The $1,500 cash floor falls on the 2025
    // carryover because the deduction uses the 2021 cash first and then the 2025 cash.
    expect(exported.charitable).toEqual([
      { category: 'cash60', amount: 1500, contributionYear: 2025 },
      { category: 'other50', amount: 60000, contributionYear: 2026 },
    ]);
    expect(exported.notes).toEqual([]);
  });

  it('T13 loses the floor amount when only a prior-year carryover exceeds the AGI limit', () => {
    const input = {
      ...withWages(2026, 300000),
      carryoverIn: { schemaVersion: 1, fromTaxYear: 2025, charitable: [
        gift(100000, 2025), { category: 'cash60', amount: 90000, contributionYear: 2025 },
      ] },
    };
    // Worksheet 2 line 28 is $150,000 (line 26) less $90,000 (line 27), or $60,000.
    // Line 30 is the least of that $60,000 room, the $90,000 cap on line 29, and the $100,000 carryover.
    // The $1,500 floor leaves $58,500 deductible. Lines 14, 18, and 31 are zero, so the floor
    // amount is also consumed. The 2025 balance is $100,000 - $58,500 - $1,500 = $40,000.
    expect(run('eval', input,
      '/charityWorksheet2Line26', '/charityWorksheet2Line27', '/charityWorksheet2Line28',
      '/charityWorksheet2Line29', '/charityWorksheet2Line30', '/charityCarryoverFloorDisallowedCapitalGain30',
      '/charityWorksheet2Line14', '/charityWorksheet2Line18', '/charityWorksheet2Line31').stdout).toEqual([
      '/charityWorksheet2Line26\t150000.00', '/charityWorksheet2Line27\t90000.00', '/charityWorksheet2Line28\t60000.00',
      '/charityWorksheet2Line29\t90000.00', '/charityWorksheet2Line30\t60000.00', '/charityCarryoverFloorDisallowedCapitalGain30\t1500.00',
      '/charityWorksheet2Line14\t0.00', '/charityWorksheet2Line18\t0.00', '/charityWorksheet2Line31\t0.00',
    ]);
    expect(exportCarryover(input).charitable).toEqual([gift(40000, 2025)]);
  });

  it('T13 exports no current-year cash carryover when only an expiring cash carryover exceeds the limit', () => {
    const input = {
      ...withWages(2026, 300000),
      carryoverIn: { schemaVersion: 1, fromTaxYear: 2025, charitable: [
        { category: 'cash60', amount: 190000, contributionYear: 2021 },
      ] },
    };
    const exported = exportCarryover(input);
    expect(exported.charitable).toEqual([]);
    expect(exported.notes).toEqual(['Expired charitable carryover: cash60, contribution year 2021, $10000.00']);
  });

  it.each([
    ['lands on a carryover in the same category', [], true, '1500.00'],
    ['is absorbed by a current gift in an earlier category', [{ ...stock, fairMarketValue: 2000, basis: 500 }], false, '0.00'],
  ] as const)('T13 reports the floor warning when the floor %s', (_label, charitableNoncash, warns, disallowed) => {
    const input = {
      ...withWages(2026, 300000),
      charitableCash: [{ organization: 'Example Charity', amount: 20000, type: 'public' }],
      charitableNoncash,
      carryoverIn: { schemaVersion: 1, fromTaxYear: 2025, charitable: [
        { category: 'cash60', amount: 5000, contributionYear: 2025 },
      ] },
    };
    const evaluated = run('eval', input, '/charityCarryoverFloorDisallowedCash60');
    expect(evaluated.stdout).toEqual([`/charityCarryoverFloorDisallowedCash60\t${disallowed}`]);
    expect(evaluated.stderr.includes(floorWarning)).toBe(warns);
    expect(run('carryover', input).stderr.includes(floorWarning)).toBe(warns);
  });

  it.each([
    [9000, 3000, 6000, 12000, [gift(3000)]],
    [5000, 4000, 5000, 11000, []],
  ] as const)('C2 applies a $%s capital gain carryover after current cash gifts', (amount, taxes, used, total, remainder) => {
    const input = charityReturn([gift(amount)], taxes);
    expect(run('eval', input, '/wantsStandardDeduction', '/scheduleALine14', '/scheduleALine15').stdout).toEqual([
      '/wantsStandardDeduction\tfalse', `/scheduleALine14\t${used}.00`, `/scheduleALine15\t${total}.00`,
    ]);
    expect(exportCarryover(input).charitable).toEqual(remainder);
  });

  it('C3 reports expired amounts and removes unused amounts after their fifth eligible year', () => {
    const input = charityReturn([gift(5000, 2018), gift(7000, 2019)]);
    const { stdout, stderr } = run('eval', input, '/scheduleALine14');
    expect(stdout).toEqual(['/scheduleALine14\t6000.00']);
    expect(stderr).toContain('Expired charitable carryover: capitalGain30, contribution year 2018, $5000.00');
    const output = exportCarryover(input);
    expect(output.charitable).toEqual([]);
    expect(output.notes).toEqual([
      'Expired charitable carryover: capitalGain30, contribution year 2018, $5000.00',
      'Expired charitable carryover: capitalGain30, contribution year 2019, $1000.00',
    ]);
  });

  it('rejects expired charitable carryover in hand-edited persister JSON', () => {
    const directory = mkdtempSync(join(tmpdir(), 'engine-carryover-json-'));
    const path = join(directory, 'return.json');
    try {
      const document = JSON.parse(run('persist', charityReturn([gift(7000, 2019)])).stdout.join('\n'));
      const [id] = document.facts['/charitableCarryovers'].item.items;
      const year = document.facts[`/charitableCarryovers/#${id}/contributionYear`];
      writeFileSync(path, JSON.stringify(document));
      const stdout: string[] = [];
      runCli(['eval', path, '/scheduleALine14'], (line) => stdout.push(line), () => {});
      expect(stdout).toEqual(['/scheduleALine14\t6000.00']);
      year.item = 2018;
      writeFileSync(path, JSON.stringify(document));
      expect(() => runCli(['eval', path, '/scheduleALine14'], () => {}, () => {}))
        .toThrow('expired charitable carryover from 2018 for tax year 2024');
    } finally {
      rmSync(directory, { recursive: true });
    }
  });

  it('completes TY2024 total tax for an adult making $24,000 with no Saver’s Credit inputs', () => {
    const input = withWages(2024, 24000);
    const { stdout, stderr } = run('eval', input, '/totalTax');
    // The TY2024 tax table uses the $9,400–$9,450 taxable income bracket.
    expect(stdout).toEqual(['/totalTax\t943.00']);
    expect(stderr).toContain('Assumed answers:');
    expect(stderr).toContain('  isStudent: false');

    const explicit = run('eval', { ...input, answers: { isStudent: false } }, '/totalTax');
    expect(explicit.stdout).toEqual(stdout);
    expect(explicit.stderr).not.toContain('  isStudent: false');
    expect(() => run('eval', { ...input, answers: { isStudent: true } }, '/totalTax'))
      .toThrow("Saver's Credit student rules not supported");
  });

  it('reports the same scope warnings as eval and refuses YAML export when a tax-scope knockout fires', () => {
    const directory = mkdtempSync(join(tmpdir(), 'engine-carryover-knockout-'));
    const path = join(directory, 'return.yaml');
    try {
      const input = { ...base, answers: { hasForeignAccounts: true } };
      writeFileSync(path, stringify(input));
      const { stderr } = run('eval', input, '/agi');
      expect(stderr).toContainEqual(expect.stringMatching(/^Warning: DF tax-scope knockouts fired:/));
      const exportOutput: string[] = [];
      const exportWarnings: string[] = [];
      expect(() => runCli(['carryover', path], (line) => exportOutput.push(line), (line) => exportWarnings.push(line)))
        .toThrow('Cannot export carryover when DF tax-scope knockouts fire');
      expect(exportOutput).toEqual([]);
      expect(exportWarnings).toEqual(stderr);
    } finally {
      rmSync(directory, { recursive: true });
    }
  });

  const versioned = { schemaVersion: 1, fromTaxYear: 2023 };
  it.each([
    ['missing schema version', { fromTaxYear: 2023 }, 'carryoverIn.schemaVersion required (1)'],
    ['unsupported schema version', { ...versioned, schemaVersion: 2 }, 'carryoverIn.schemaVersion must be 1'],
    ['unknown key', { ...versioned, unknown: 1 }, "Unknown field 'carryoverIn.unknown'"],
    ['flat capital-loss key', { shortTermCapitalLoss: 1000 }, "Unknown field 'carryoverIn.shortTermCapitalLoss'"],
    ['flat prior-year key', { priorYearTax: 1000, priorYearReturn: 'filedFullYear' }, "Unknown field 'carryoverIn.priorYearTax'"],
    ['mixed legacy key', { ...versioned, shortTermCapitalLoss: 1 }, "Unknown field 'carryoverIn.shortTermCapitalLoss'"],
    ['negative amount', { ...versioned, charitable: [gift(-1)] }, 'carryoverIn.charitable[0].amount must be a plain nonnegative decimal'],
    ['zero prior-year tax without residency', {
      ...versioned, priorYear: { tax: 0, agi: 10000, returnStatus: 'filedFullYear' },
    }, 'carryoverIn.priorYear.citizenOrResidentAllPriorYear is required when tax is zero'],
    ['contribution year after fromTaxYear', { ...versioned, charitable: [gift(1, 2024)] },
      'carryoverIn.charitable[0].contributionYear must be a positive integer no later than fromTaxYear'],
    ['invalid category', { ...versioned, charitable: [{ ...gift(1), category: 'cash50' }] },
      'carryoverIn.charitable[0].category must be cash60, other50, or capitalGain30'],
  ])('rejects %s during import', (_label, carryoverIn, error) => {
    expect(() => parseReturn(stringify({ ...base, carryoverIn }))).toThrow(error);
  });

  it('caps cash60 at 60% of AGI, expires the 2019 balance, and exports the 2024 excess', () => {
    const input = charityReturn([{ category: 'cash60', amount: 2000, contributionYear: 2019 }]);
    input.charitableCash[0].amount = 16000;
    expect(run('eval', input, '/scheduleALine11', '/scheduleALine14', '/scheduleALine15').stdout).toEqual([
      '/scheduleALine11\t14400.00', '/scheduleALine14\t0.00', '/scheduleALine15\t14400.00',
    ]);
    const output = exportCarryover(input);
    expect(output.charitable).toEqual([{ category: 'cash60', amount: 1600, contributionYear: 2024 }]);
    expect(output.notes).toEqual(['Expired charitable carryover: cash60, contribution year 2019, $2000.00']);
  });

  it('deducts current other50 gifts before other50 carryover within the remaining limit', () => {
    const input = {
      ...charityReturn([{ category: 'other50', amount: 5000, contributionYear: 2023 }]),
      charitableNoncash: [{ ...stock, dateAcquired: '2024-06-15', dateGiven: '2024-11-15', fairMarketValue: 4000, basis: 3000 }],
    };
    expect(run('eval', input, '/scheduleALine12', '/scheduleALine14', '/scheduleALine15').stdout).toEqual([
      '/scheduleALine12\t3000.00', '/scheduleALine14\t3000.00', '/scheduleALine15\t12000.00',
    ]);
    expect(exportCarryover(input).charitable).toEqual([{ category: 'other50', amount: 2000, contributionYear: 2023 }]);
  });

  it('uses current-year gifts first and uses the oldest remaining carryover first', () => {
    const input = {
      ...charityReturn([gift(4000, 2023), gift(4000, 2021)]),
      charitableNoncash: [{ ...stock, dateGiven: '2024-11-15', fairMarketValue: 1000, basis: 200 }],
    };
    expect(run('eval', input, '/scheduleALine12', '/scheduleALine14').stdout).toEqual([
      '/scheduleALine12\t1000.00', '/scheduleALine14\t5000.00',
    ]);
    expect(exportCarryover(input).charitable).toEqual([gift(3000, 2023)]);
  });

  it('rejects a standard-deduction carryover year', () => {
    expect(() => exportCarryover(charityReturn([gift(5000)])))
      .toThrow('charitable carryover in a standard-deduction year not supported');
  });

  it('applies allowed cash and other carryovers before calculating the capital gain limit', () => {
    const input = charityReturn([
      { category: 'cash60', amount: 1000, contributionYear: 2023 },
      { category: 'other50', amount: 2000, contributionYear: 2023 },
      gift(4000),
    ]);
    expect(run('eval', input, '/scheduleALine14').stdout).toEqual(['/scheduleALine14\t6000.00']);
    expect(exportCarryover(input).charitable).toEqual([gift(1000)]);
  });

  it('records IRA basis from the rollover allocation and the HSA testing-period deadline', () => {
    const input = {
      ...withWages(2026, 60000),
      hsa: { coverage: 'selfOnly', monthsCovered: 7, coveredOnDecember1: true, personalContributions: 3000 },
      retirementDistributions: [{
        payer: 'Example 401k Plan', gross: 100000, afterTaxBasis: 20000, code: 'G', date: '2026-03-01',
        destinations: [
          { kind: 'direct', account: 'traditionalIra', amount: 32000 },
          { kind: 'direct', account: 'plan', amount: 50000 },
          { account: 'cash', amount: 18000 },
        ],
      }],
    };
    const output = exportCarryover(input);
    expect(output.iraBasisAdded).toBe(2000);
    expect(output.notes).toEqual([
      'HSA: no outstanding excess contributions in the supported return.',
      expect.stringContaining('HSA last-month rule testing period ends December 31, 2027.'),
      expect.stringContaining('Traditional IRA basis added by after-tax rollovers: $2000.00.'),
    ]);
  });
});
