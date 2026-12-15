import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { runCli } from '../src/cli.js';
import { loadDictionary } from '../src/dictionary.js';
import type { FactDictionary } from '../src/dictionary.js';
import { buildGraph, concretePaths, evaluateKnockouts, readFact } from '../src/graph.js';
import { parseReturn } from '../src/input/schema.js';
import { toPersister } from '../src/input/toPersister.js';

const fixture = readFileSync(new URL('../fixtures/synthetic/single-w2-60k-ty2026.yaml', import.meta.url), 'utf8');

describe('investment income', () => {
  let dictionary: FactDictionary;

  beforeAll(() => {
    dictionary = loadDictionary({ taxYear: 2026 });
  });

  it('includes taxable interest and reports exempt interest on line 2a', () => {
    const input = fixture.replace('wages: 60000', 'wages: 200000') + `
form1099Ints:
  - payer: Example Bank
    interest: 3000
    treasuryInterest: 1000
    taxExemptInterest: 500
`;
    const graph = buildGraph(dictionary, toPersister(parseReturn(input)));
    for (const [path, value] of Object.entries({
      '/hasInterestReports': 'true',
      '/interestIncome': '4000.00',
      '/taxExemptInterest': '500.00',
      '/agi': '204000.00',
      '/requiresScheduleB': 'true',
      '/hasInterestIncomeAndAgiAboveThresholdForSingleOrHoh': 'false',
      // Form 8960 line 12 is $4,000 taxable interest. Line 15 is $204,000 - $200,000.
      // Line 17 is $4,000 (the lesser amount on line 16) × 3.8% = $152.
      '/form8960Line17': '152.00',
    })) {
      expect(readFact(graph, path)).toEqual({ complete: true, value });
    }
    const fired = evaluateKnockouts(graph).fired.map(({ path }) => path);
    expect(fired).not.toContain('/flowKnockoutTaxExemptInterest');

    const directory = mkdtempSync(join(tmpdir(), 'engine-investment-income-'));
    try {
      const path = join(directory, 'return.yaml');
      writeFileSync(path, input);
      const diagnostics: string[] = [];
      runCli(['eval', path, '/form8960Line17'], () => {}, (line) => diagnostics.push(line));
      expect(diagnostics.filter((line) => line.startsWith('Warning: DF tax-scope'))).toEqual([]);
    } finally {
      rmSync(directory, { recursive: true });
    }
  });

  it('reports ordinary and qualified dividends and capital gain distributions on their own lines', () => {
    const graph = buildGraph(dictionary, toPersister(parseReturn(fixture + `
form1099Divs:
  - payer: Example Fund
    ordinaryDividends: 10000
    qualifiedDividends: 8000
    capitalGainDistributions: 2000
    exemptInterestDividends: 750
`)));
    for (const [path, value] of Object.entries({
      '/ordinaryDividends': '10000.00',
      '/qualifiedDividends': '8000.00',
      '/capitalGainsOrLosses': '2000.00',
      '/capitalGainsScheduleDNotRequired': 'true',
      '/taxExemptInterest': '750.00',
      '/totalIncome': '72000.00',
    })) {
      expect(readFact(graph, path)).toEqual({ complete: true, value });
    }
  });

  it('adds exempt interest and withholding in cents before rounding their lines', () => {
    const graph = buildGraph(dictionary, toPersister(parseReturn(fixture + `
form1099Ints:
  - payer: Example Bank
    interest: 600.50
    taxExemptInterest: 10.50
    federalWithholding: 10.50
  - payer: Example Treasury
    treasuryInterest: 900.50
    federalWithholding: 10.50
form1099Divs:
  - payer: Example Fund
    exemptInterestDividends: 20.50
    federalWithholding: 0.50
`)));
    for (const [path, value] of Object.entries({
      '/interestIncome': '1502.00',
      '/taxExemptInterest': '31.00',
      '/form1099Withholding': '21.50',
      '/totalWithholding': '7022.00',
      '/requiresScheduleB': 'true',
      '/capitalGainsScheduleDNotRequired': 'false',
    })) {
      expect(readFact(graph, path)).toEqual({ complete: true, value });
    }
  });

  it('adds Form 1099-DIV box 4 to line 25b and total payments', () => {
    const statement = fixture + `
form1099Divs:
  - payer: Example Fund
    ordinaryDividends: 1000
    qualifiedDividends: 1000
`;
    const withoutBox4 = toPersister(parseReturn(statement));
    const withBox4 = toPersister(parseReturn(statement + '    federalWithholding: 1000\n'));
    const withholdingPath = Object.keys(withoutBox4).find((path) =>
      path.startsWith('/form1099Divs/') && path.endsWith('/writableFederalWithholding'),
    )!;
    expect(withoutBox4[withholdingPath]).toMatchObject({ item: '0.00' });
    const legacyFacts = { ...withoutBox4 };
    delete legacyFacts[withholdingPath];

    for (const [facts, withholding, payments] of [
      [withoutBox4, '0.00', '7000.00'],
      [legacyFacts, '0.00', '7000.00'],
      [withBox4, '1000.00', '8000.00'],
    ] as const) {
      const graph = buildGraph(dictionary, facts);
      expect(readFact(graph, '/form1099Withholding')).toEqual({ complete: true, value: withholding });
      expect(readFact(graph, '/totalPayments')).toEqual({ complete: true, value: payments });
    }
  });

  it('retains the early withdrawal penalty knockout and accepts private activity bonds', () => {
    const graph = buildGraph(dictionary, toPersister(parseReturn(fixture + `
form1099Ints:
  - payer: Example Bank
    earlyWithdrawalPenalty: 25
    foreignTaxPaid: 10
    taxExemptInterest: 100
    privateActivityBondInterest: 100
`)));
    const fired = evaluateKnockouts(graph).fired.filter(({ category }) => category === 'tax-scope')
      .map(({ path }) => path);
    expect(fired).toEqual([
      '/flowIsKnockedOut', '/flowKnockoutHasEarlyWithdrawlPenalty',
    ]);
    expect(readFact(graph, '/form6251Line2g')).toEqual({ complete: true, value: '100.00' });
    expect(readFact(graph, '/sched3Line1')).toEqual({ complete: true, value: '10.00' });
  });

  it('reports a $250 foreign tax credit on Schedule 3 and reduces total tax by $250', () => {
    const statements = fixture + `
form1099Divs:
  - { payer: Example Fund A, ordinaryDividends: 1000, foreignTaxPaid: 100 }
  - { payer: Example Fund B, ordinaryDividends: 1500, foreignTaxPaid: 150 }
`;
    const graph = buildGraph(dictionary, toPersister(parseReturn(statements)));
    const withoutCredit = buildGraph(dictionary, toPersister(parseReturn(
      statements.replaceAll(/foreignTaxPaid: \d+/g, 'foreignTaxPaid: 0'),
    )));
    for (const path of ['/sched3Line1', '/line8OfSchedule3']) {
      expect(readFact(graph, path)).toEqual({ complete: true, value: '250.00' });
    }
    expect(readFact(graph, '/hasSchedule3')).toEqual({ complete: true, value: 'true' });
    expect(readFact(withoutCredit, '/totalTax')).toEqual({ complete: true, value: '5323.00' });
    expect(readFact(graph, '/totalTax')).toEqual({ complete: true, value: '5073.00' });
  });

  it('F1 limits the Schedule 3 credit to Form 1040 line 16 when tax is smaller', () => {
    const statements = fixture + 'form1099Divs: [{ payer: Example Fund, ordinaryDividends: 100, foreignTaxPaid: 250 }]\n';
    const lowTax = buildGraph(dictionary, toPersister(parseReturn(statements.replaceAll('60000', '17000'))));
    const line16 = readFact(lowTax, '/tentativeTaxFromTaxableIncome');
    expect(line16).toEqual({ complete: true, value: '101.00' });
    expect(readFact(lowTax, '/sched3Line1')).toEqual(line16);

    const higherTax = buildGraph(dictionary, toPersister(parseReturn(statements)));
    expect(readFact(higherTax, '/sched3Line1')).toEqual({ complete: true, value: '250.00' });
  });

  it('F2 guards Form 8615 using year-end age and the year-specific unearned income threshold', () => {
    const adult = fixture + 'form1099Ints: [{ payer: Example Bank, interest: 20000 }]\n';
    const minor = adult.replace('1990-01-01', '2009-06-01');
    const message = 'Form 8615 (tax for certain children with unearned income) not supported';
    expect(() => parseReturn(minor)).toThrow(message);
    expect(() => parseReturn(adult)).not.toThrow();
    expect(() => parseReturn(minor.replace('2009-06-01', '2002-12-31'))).not.toThrow();

    const combined = minor.replace('interest: 20000', 'interest: 1000, treasuryInterest: 500, taxExemptInterest: 2000') +
      'form1099Divs: [{ payer: Example Fund, ordinaryDividends: 700, qualifiedDividends: 300, capitalGainDistributions: 500 }]\n';
    expect(() => parseReturn(combined)).not.toThrow();
    expect(() => parseReturn(combined.replace('Distributions: 500', 'Distributions: 500.01'))).toThrow(message);
    expect(() => parseReturn(combined.replace('taxYear: 2026', 'taxYear: 2024'))).toThrow(message);
  });

  it.each([
    ['section1202Gain', '2c'],
    ['cashLiquidation', '9'],
    ['noncashLiquidation', '10'],
  ])('F4 rejects positive 1099-DIV %s in box %s', (field, box) => {
    const input = fixture + `form1099Divs: [{ payer: Example Fund, ${field}: 1 }]\n`;
    expect(() => parseReturn(input)).toThrow(`box ${box} not supported`);
    expect(() => parseReturn(input.replace(`${field}: 1`, `${field}: 0`))).not.toThrow();
  });

  it('F5 rejects a 1099-DIV FATCA filing requirement', () => {
    const input = fixture + 'form1099Divs: [{ payer: Example Fund, fatcaFilingRequired: true }]\n';
    expect(() => parseReturn(input)).toThrow('FATCA filing (Form 8938) not supported');
  });

  it('applies the $300 box 7 limit across reported foreign tax amounts', () => {
    const inputs = fixture + `
form1099Ints:
  - { payer: Example Bank, foreignTaxPaid: 50 }
form1099Divs:
  - { payer: Example Fund A, foreignTaxPaid: 150 }
  - { payer: Example Fund B, foreignTaxPaid: 100.01 }
`;
    expect(() => parseReturn(inputs)).toThrow(/box 7.*Form 1116 not supported/i);
    const graph = buildGraph(dictionary, toPersister(parseReturn(inputs.replace('100.01', '100.00'))));
    expect(readFact(graph, '/sched3Line1')).toEqual({ complete: true, value: '300.00' });
    expect(readFact(graph, '/flowKnockoutHasForeignTaxPaid')).toEqual({ complete: true, value: 'false' });
    expect(() => parseReturn(fixture + 'form1099Ints: [{ payer: Example Bank, foreignTaxPaid: 301 }]\n'))
      .toThrow(/box 6.*Form 1116 not supported/i);
  });

  it.each([
    ['single', 300, '300.00', 'false'],
    ['single', 300.01, '0.00', 'true'],
    ['marriedFilingJointly', 600, '600.00', 'false'],
    ['marriedFilingJointly', 600.01, '0.00', 'true'],
  ])('applies the graph election limit for %s at $%s', (status, foreignTaxPaid, credit, requiresForm1116) => {
    const input = parseReturn(fixture + 'form1099Divs: [{ payer: Example Fund }]\n');
    const facts = toPersister({
      ...input,
      form1099Divs: input.form1099Divs?.map((statement) => ({ ...statement, foreignTaxPaid })),
    });
    facts['/filingStatus'] = {
      $type: 'gov.irs.factgraph.persisters.EnumWrapper',
      item: { enumOptionsPath: '/filingStatusOptions', value: [status] },
    };
    if (status === 'marriedFilingJointly') {
      facts['/maritalStatus'] = {
        $type: 'gov.irs.factgraph.persisters.EnumWrapper',
        item: { enumOptionsPath: '/maritalStatusOptions', value: ['married'] },
      };
      const [primary, spouse] = concretePaths(buildGraph(dictionary, facts), '/filers/*')!;
      for (const field of ['dateOfBirth', 'isBlind', 'canBeClaimed']) {
        facts[`${spouse}/${field}`] = facts[`${primary}/${field}`];
      }
      facts[`${spouse}/isUsCitizenFullYear`] = { $type: 'gov.irs.factgraph.persisters.BooleanWrapper', item: true };
    }
    const graph = buildGraph(dictionary, facts);
    expect(readFact(graph, '/sched3Line1')).toEqual({ complete: true, value: credit });
    expect(readFact(graph, '/flowKnockoutHasForeignTaxPaid')).toEqual({ complete: true, value: requiresForm1116 });
  });

  it.each([
    [599.20, 'false', '1500.00', '1001.00'],
    [600.20, 'true', '1500.00', '1000.00'],
  ])('rounds ordinary and qualified dividend payer rows when Schedule B is required', (
    thirdPayerOrdinary, requiresScheduleB, ordinaryDividends, qualifiedDividends,
  ) => {
    const graph = buildGraph(dictionary, toPersister(parseReturn(fixture + `
form1099Divs:
  - { payer: Example Fund A, ordinaryDividends: 400.40, qualifiedDividends: 400.40 }
  - { payer: Example Fund B, ordinaryDividends: 500.40, qualifiedDividends: 300.40 }
  - { payer: Example Fund C, ordinaryDividends: ${thirdPayerOrdinary}, qualifiedDividends: 300.00 }
`)));
    expect(readFact(graph, '/requiresScheduleB')).toEqual({ complete: true, value: requiresScheduleB });
    expect(readFact(graph, '/ordinaryDividends')).toEqual({ complete: true, value: ordinaryDividends });
    expect(readFact(graph, '/qualifiedDividends')).toEqual({ complete: true, value: qualifiedDividends });
  });

  it('F6 keeps Form 1040 line 3a at or below line 3b when Schedule B rounds two payers', () => {
    const graph = buildGraph(dictionary, toPersister(parseReturn(fixture + `
form1099Divs:
  - { payer: Example Fund A, ordinaryDividends: 750.40, qualifiedDividends: 750.40 }
  - { payer: Example Fund B, ordinaryDividends: 750.40, qualifiedDividends: 750.40 }
`)));
    expect(readFact(graph, '/requiresScheduleB')).toEqual({ complete: true, value: 'true' });
    const line3b = readFact(graph, '/ordinaryDividends');
    expect(line3b).toEqual({ complete: true, value: '1500.00' });
    expect(readFact(graph, '/qualifiedDividends')).toEqual(line3b);
  });

  it.each([
    ['ordinaryDividends: 1000, qualifiedDividends: 1001', /box 1b.*box 1a/i],
    ['collectiblesGain: 1', /boxes 2b and 2d.*box 2a/i],
    ['capitalGainDistributions: 1, unrecapturedSection1250Gain: 0.75, collectiblesGain: 0.26', /boxes 2b and 2d.*box 2a/i],
    ['foreignTaxPaid: 301', /box 7.*Form 1116 not supported/i],
    ['unknownBox: 1', /Unknown field 'form1099Divs\[0\].unknownBox'/],
  ])('rejects invalid or unsupported dividends with %s', (boxes, message) => {
    expect(() => parseReturn(fixture + `form1099Divs: [{ payer: Example Fund, ${boxes} }]\n`)).toThrow(message);
  });
});
