import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { loadDictionary } from '../src/dictionary.js';
import { buildGraph } from '../src/graph.js';
import { parseReturn } from '../src/input/schema.js';
import { toPersister } from '../src/input/toPersister.js';
import { checkScope } from '../src/scope.js';

// Guards in checkScope that a YAML return cannot reach are tested here by editing the facts
// the YAML maps to. The guards a YAML return can reach are tested next to their forms.
const dictionary = loadDictionary({ taxYear: 2026 });
const wages = readFileSync(new URL('../fixtures/synthetic/single-w2-400k-ty2026.yaml', import.meta.url), 'utf8');
const wrap = (type: string, item: unknown) => ({ $type: `gov.irs.factgraph.persisters.${type}Wrapper`, item });

function scopeCheck(yaml: string, edit: (facts: Record<string, unknown>) => void = () => {}) {
  const facts = toPersister(parseReturn(yaml));
  edit(facts);
  return () => checkScope(buildGraph(dictionary, facts));
}

describe('checkScope', () => {
  it('accepts a return with no unsupported inputs', () => {
    expect(scopeCheck(wages)).not.toThrow();
  });

  it.each(['marriedFilingJointly', 'marriedFilingSeparately', 'headOfHousehold', 'qualifiedSurvivingSpouse'])(
    'requires a single filer, not %s', (status) => {
      const setStatus = (facts: Record<string, unknown>) => {
        facts['/filingStatus'] = wrap('Enum', { enumOptionsPath: '/filingStatusOptions', value: [status] });
      };
      expect(scopeCheck(wages, setStatus)).toThrow('only filingStatus single is supported');
    });

  it('rejects a retirement distribution whose date was removed', () => {
    const yaml = `${wages}retirementDistributions:
  - payer: Example 401k Plan
    gross: 100000
    afterTaxBasis: 20000
    code: G
    date: 2026-03-01
    destinations:
      - { kind: direct, account: plan, amount: 100000 }
`;
    expect(scopeCheck(yaml)).not.toThrow();
    const removeDate = (facts: Record<string, unknown>) => {
      for (const path of Object.keys(facts)) if (/^\/retirementDistributions\/#[^/]+\/date$/.test(path)) delete facts[path];
    };
    expect(scopeCheck(yaml, removeDate)).toThrow('incomplete retirement distribution inputs');
  });

  it('rejects HSA contributions when the contribution limit cannot be computed', () => {
    const yaml = wages.replace('7600', '2900') + '    box12W: 100\nhsa:\n  coverage: selfOnly\n  monthsCovered: 12\n';
    expect(scopeCheck(yaml)).not.toThrow();
    const removeCoverage = (facts: Record<string, unknown>) => {
      for (const path of Object.keys(facts)) if (path.endsWith('/typeOfHdhp')) delete facts[path];
    };
    expect(scopeCheck(yaml, removeCoverage)).toThrow('Incomplete HSA contribution limit');
  });
});
