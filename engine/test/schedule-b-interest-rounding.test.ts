import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { loadDictionary } from '../src/dictionary.js';
import { buildGraph, readFact } from '../src/graph.js';
import { parseReturn } from '../src/input/schema.js';
import { toPersister } from '../src/input/toPersister.js';

const fixture = readFileSync(new URL('../fixtures/synthetic/single-w2-60k-ty2026.yaml', import.meta.url), 'utf8');

it.each([
  ['', '1401.00', 'false'],
  ['  - { payer: Third Bank, interest: 100.40 }\n', '1500.00', 'true'],
])('uses the Schedule B payer rows when required (%s)', (thirdPayer, interest, requiresScheduleB) => {
  const input = parseReturn(fixture + `
form1099Ints:
  - { payer: First Bank, interest: 700.40 }
  - { payer: Second Bank, treasuryInterest: 700.40 }
${thirdPayer}`);
  const graph = buildGraph(loadDictionary({ taxYear: input.taxYear }), toPersister(input));
  expect(readFact(graph, '/requiresScheduleB')).toEqual({ complete: true, value: requiresScheduleB });
  expect(readFact(graph, '/interestIncome')).toEqual({ complete: true, value: interest });
});
