import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { literalsInFile } from '../scripts/constants-inventory.js';
import { defaultXmlDir } from '../src/dictionary.js';

it('keeps nonzero dollar literals out of the ordinary tax schedule and standard deduction formulas', () => {
  const violations = ['taxCalculations.xml', 'standardDeduction.xml'].flatMap((file) => {
    const literals = literalsInFile(file, readFileSync(join(defaultXmlDir, file), 'utf8'));
    return literals.filter(({ tag, path }) => tag === 'Dollar' &&
      (file === 'standardDeduction.xml' || path.startsWith('/ordinaryRateScheduleOn') ||
        path === '/tentativeTaxFromTaxableIncome'));
  });
  const locations = violations.map(({ file, line, path, value }) => `${file}:${line}: ${path} contains <Dollar>${value}</Dollar>`);
  expect(locations, locations.join('\n')).toEqual([]);
});
