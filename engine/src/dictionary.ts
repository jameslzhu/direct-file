import { readdirSync, readFileSync } from 'node:fs';
import { join, posix } from 'node:path';
import { fileURLToPath } from 'node:url';
import { XMLParser, XMLValidator } from 'fast-xml-parser';
import processFactsToDigestWrapper from '../../direct-file/df-client/df-client-app/src/fact-dictionary/generate-src/processFactsToDigestWrapper.js';
import { sfg } from './scalajs.js';
import type { FactDictionary } from './scalajs.js';
import type { CompNodeConfigDigestWrapper } from '../../direct-file/df-client/js-factgraph-scala/src/typings/DigestNodeWrapper.js';

export type { FactDictionary } from './scalajs.js';

const defaultXmlDir = fileURLToPath(new URL(
  '../../direct-file/backend/src/main/resources/tax/',
  import.meta.url,
));

// The native dictionary does not expose writability to JavaScript.
const writableTypesByDictionary = new WeakMap<FactDictionary, ReadonlyMap<string, string | null>>();
export interface KnockoutCheck {
  path: string;
  firesWhen: boolean;
  blockSubmission: boolean;
}

const knockoutChecksByDictionary = new WeakMap<FactDictionary, readonly KnockoutCheck[]>();
const dependenciesByDictionary = new WeakMap<FactDictionary, ReadonlyMap<string, readonly string[]>>();

function collectDependencies(node: CompNodeConfigDigestWrapper, context: string, paths: Set<string>): void {
  if (node.typeName === 'Dependency' || node.typeName === 'Find' || node.typeName === 'Filter') {
    const path = posix.resolve(context, node.options.path);
    paths.add(path);
    if (node.typeName !== 'Dependency') context = `${path}/*`;
  }
  for (const child of node.children) collectDependencies(child, context, paths);
}

export function loadDictionary(xmlDir = defaultXmlDir): FactDictionary {
  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: '@',
    ignoreDeclaration: true,
    trimValues: true,
    parseAttributeValue: false,
  });

  const files = readdirSync(xmlDir).filter((name) => name.endsWith('.xml')).sort();
  if (files.length === 0) {
    throw new Error(`No fact dictionary XML files found in ${xmlDir}`);
  }

  const rawFacts = files.flatMap((name) => {
    const path = join(xmlDir, name);
    const xml = readFileSync(path, 'utf8');
    const validation = XMLValidator.validate(xml, { allowBooleanAttributes: true });
    if (validation !== true) {
      const { msg, line, col } = validation.err;
      throw new Error(`${path}:${line}:${col}: ${msg}`);
    }

    const module = parser.parse(xml).FactDictionaryModule;
    if (!module) {
      throw new Error(`${path}: expected a FactDictionaryModule root element`);
    }

    const facts = module.Facts?.Fact;
    return facts === undefined ? [] : [facts].flat() as {
      '@path': string;
      Name?: string;
      BlockSubmissionOnTrue?: unknown;
    }[];
  });

  const wrappedFacts = processFactsToDigestWrapper(rawFacts);
  const checks = new Map<string, KnockoutCheck>();
  for (const fact of rawFacts) {
    const path = fact['@path'];
    const blockSubmission = Object.hasOwn(fact, 'BlockSubmissionOnTrue');
    if (blockSubmission || /knock(?:ed)?out/i.test(path) || /KO(?:[A-Z]|$)/.test(path) ||
        /\bknockout\b/i.test(fact.Name ?? '')) {
      checks.set(path, { path, firesWhen: true, blockSubmission });
    }
  }
  const flow = wrappedFacts.find(({ path }) => path === '/flowIsKnockedOut')?.derived;
  if (flow) {
    if (flow.typeName !== 'Any') throw new Error('Expected /flowIsKnockedOut to derive from Any');
    for (const term of flow.children) {
      const negated = term.typeName === 'Not';
      const dependency = negated ? term.children[0] : term;
      if (dependency?.typeName !== 'Dependency') {
        throw new Error('Expected a dependency in /flowIsKnockedOut');
      }
      const path = posix.resolve('/flowIsKnockedOut', dependency.options.path);
      checks.set(path, { path, firesWhen: !negated, blockSubmission: checks.get(path)?.blockSubmission ?? false });
    }
  }

  const meta = new sfg.DigestMetaWrapper('2024').toNative();
  const facts = wrappedFacts.map(({ path, writable, derived, placeholder }) =>
    sfg.DigestNodeWrapperFactory.toNative(new sfg.DigestNodeWrapper(path, writable, derived, placeholder))
  );
  const config = sfg.FactDictionaryConfig.create(meta, facts);
  const dictionary: FactDictionary = sfg.FactDictionaryFactory.fromConfig(config);
  writableTypesByDictionary.set(dictionary, new Map(wrappedFacts.map(({ path, writable }) => [
    path, writable?.typeName ?? null,
  ])));
  dependenciesByDictionary.set(dictionary, new Map(wrappedFacts.map(({ path, derived, placeholder }) => {
    const dependencies = new Set<string>();
    // Keep inherited collection members distinct from wildcard searches in the formula.
    const context = path.replace(/\/\*(?=\/|$)/g, '/:member');
    if (derived) collectDependencies(derived, context, dependencies);
    if (placeholder) collectDependencies(placeholder, context, dependencies);
    return [path, [...dependencies]];
  })));

  knockoutChecksByDictionary.set(dictionary, [...checks.values()].sort((a, b) => a.path.localeCompare(b.path)));
  return dictionary;
}

export function getFactWritableTypes(dictionary: FactDictionary): ReadonlyMap<string, string | null> | undefined {
  return writableTypesByDictionary.get(dictionary);
}

export function getFactDependencies(dictionary: FactDictionary, path: string): readonly string[] | undefined {
  return dependenciesByDictionary.get(dictionary)?.get(path);
}

export function getKnockoutChecks(dictionary: FactDictionary): readonly KnockoutCheck[] {
  return knockoutChecksByDictionary.get(dictionary) ?? [];
}
