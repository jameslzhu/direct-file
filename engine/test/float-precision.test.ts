import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, posix } from 'node:path';
import { XMLParser } from 'fast-xml-parser';
import { describe, expect, it } from 'vitest';
import { factDependencyClosure } from '../src/closure.js';
import { getDictionaryModulePaths, loadDictionary } from '../src/dictionary.js';
import { buildGraph } from '../src/graph.js';
import type { ConcretePath } from '../src/scalajs.js';

// Add and Subtract convert a Rational operand to Dollar through a 32-bit float
// (Add.scala and Subtract.scala in fact-graph-scala). No such node may be on the
// path to /totalTax. Multiply is exact and not checked here.
type NumericType = 'Dollar' | 'Rational' | 'Int';

function elements(value: unknown): [string, unknown][] {
  if (typeof value !== 'object' || value === null) return [];
  return Object.entries(value).flatMap(([tag, child]) =>
    tag.startsWith('@') || tag.startsWith('#')
      ? []
      : (Array.isArray(child) ? child : [child]).map((item): [string, unknown] => [tag, item])
  );
}

// Returns the paths of facts whose formula adds or subtracts Rational and Dollar operands.
function mixedAddSubtractFacts(xmlDir: string | undefined, root: string): string[] {
  const dictionary = loadDictionary({ xmlDir });
  const graph = buildGraph(dictionary, {});
  const closure = factDependencyClosure(dictionary, [root]);
  const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@', parseTagValue: false, ignoreDeclaration: true });
  const found: string[] = [];

  function typeOf(tag: string, node: unknown, context: string, path: string): NumericType | undefined {
    if (tag === 'Dollar' || tag === 'Rational' || tag === 'Int') return tag;
    if (tag === 'Dependency' && typeof node === 'object' && node !== null && '@path' in node) {
      const target = posix.resolve(context, String(node['@path'])).replace(/\/\*(?=\/|$)/g, '/?');
      const value = graph.getFact(target as ConcretePath)?.value as { $classData?: { name: string } } | undefined;
      const name = value?.$classData?.name.split('.').at(-1);
      return name === 'DollarNode' ? 'Dollar' : name === 'RationalNode' ? 'Rational' : name === 'IntNode' ? 'Int' : undefined;
    }
    if ((tag === 'Filter' || tag === 'Find') && typeof node === 'object' && node !== null && '@path' in node) {
      context = posix.resolve(context, String(node['@path'])) + '/*';
    }
    const operands = elements(node).flatMap(([key, child]) =>
      key === 'Minuend' || key === 'Subtrahends' || key === 'Dividend' || key === 'Divisors'
        ? elements(child)
        : [[key, child] as [string, unknown]]
    );
    const types = operands.map(([key, child]) => typeOf(key, child, context, path));
    if ((tag === 'Add' || tag === 'Subtract') && types.includes('Dollar') && types.includes('Rational')) found.push(path);
    if (tag === 'RoundToInt' || tag === 'Count') return 'Int';
    if (tag === 'TruncateCents') return 'Rational';
    if (['When', 'All', 'Any', 'Not', 'Equal', 'IsComplete', 'GreaterThan', 'LessThan',
      'GreaterThanOrEqual', 'LessThanOrEqual', 'Find', 'Filter'].includes(tag)) return undefined;
    if (types.includes('Dollar')) return 'Dollar';
    if (types.includes('Rational') || (tag === 'Divide' && types.includes('Int'))) return 'Rational';
    return types.find((type) => type !== undefined);
  }

  for (const file of getDictionaryModulePaths(dictionary)) {
    const parsed = parser.parse(readFileSync(file, 'utf8')).FactDictionaryModule.Facts?.Fact;
    for (const fact of parsed === undefined ? [] : Array.isArray(parsed) ? parsed : [parsed]) {
      if (closure.has(fact['@path'])) typeOf('Derived', fact.Derived, fact['@path'], fact['@path']);
    }
  }
  return [...new Set(found)];
}

describe('float precision', () => {
  it('has no Add or Subtract mixing Rational and Dollar in the /totalTax closure', () => {
    expect(mixedAddSubtractFacts(undefined, '/totalTax')).toEqual([]);
  }, 20_000);

  it('detects a mixed Subtract that is added to /totalTax', () => {
    const directory = mkdtempSync(join(tmpdir(), 'engine-float-'));
    try {
      cpSync(new URL('../../direct-file/backend/src/main/resources/tax/', import.meta.url), directory, { recursive: true });
      const tax = join(directory, 'taxCalculations.xml');
      writeFileSync(tax, readFileSync(tax, 'utf8')
        .replace('<Dependency path="/taxLessNonRefundableCredits" />', `<Dependency path="/taxLessNonRefundableCredits" />
            <Dependency path="/floatPrecisionProbe" />`)
        .replace('</Facts>', `
    <Fact path="/floatPrecisionProbe">
      <Derived>
        <Subtract>
          <Minuend><Dollar>0</Dollar></Minuend>
          <Subtrahends><Rational>1/10</Rational></Subtrahends>
        </Subtract>
      </Derived>
    </Fact>
  </Facts>`));
      expect(mixedAddSubtractFacts(directory, '/totalTax')).toEqual(['/floatPrecisionProbe']);
    } finally {
      rmSync(directory, { recursive: true });
    }
  }, 20_000);
});
