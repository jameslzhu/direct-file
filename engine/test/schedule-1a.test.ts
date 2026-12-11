import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseReturn } from '../src/input/schema.js';

const base = readFileSync(new URL('../fixtures/synthetic/single-w2-400k-ty2026.yaml', import.meta.url), 'utf8');

describe('Schedule 1-A scope', () => {
  it('uses the January 1 age boundary for the TY2026 senior deduction', () => {
    expect(() => parseReturn(base.replace('1990-01-01', '1962-01-01')))
      .toThrow('Schedule 1-A (OBBBA senior deduction) not supported yet');
    expect(() => parseReturn(base.replace('1990-01-01', '1962-01-02'))).not.toThrow();
    expect(() => parseReturn(base.replace('2026', '2024').replace('1990-01-01', '1960-01-01'))).not.toThrow();
  });

  it.each(['qualifiedTips', 'qualifiedOvertime', 'carLoanInterest'])('rejects a positive %s amount', (field) => {
    expect(() => parseReturn(base + `${field}: 1\n`)).toThrow('Schedule 1-A not supported yet');
    expect(() => parseReturn(base + `${field}: 0\n`)).not.toThrow();
  });
});
