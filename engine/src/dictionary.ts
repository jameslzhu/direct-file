import { readdirSync, readFileSync } from 'node:fs';
import { join, posix } from 'node:path';
import { fileURLToPath } from 'node:url';
import { XMLParser, XMLValidator } from 'fast-xml-parser';
import processFactsToDigestWrapper from '../../direct-file/df-client/df-client-app/src/fact-dictionary/generate-src/processFactsToDigestWrapper.js';
import { factDependencyClosure } from './closure.js';
import { sfg } from './scalajs.js';
import type { FactDictionary } from './scalajs.js';
import { DEFAULT_TAX_YEAR, requireSupportedTaxYear } from './taxYear.js';
import type { TaxYear } from './taxYear.js';
import type { CompNodeConfigDigestWrapper } from '../../direct-file/df-client/js-factgraph-scala/src/typings/DigestNodeWrapper.js';

export type { FactDictionary } from './scalajs.js';
export { SUPPORTED_TAX_YEARS } from './taxYear.js';

export const defaultXmlDir = fileURLToPath(new URL(
  '../../direct-file/backend/src/main/resources/tax/',
  import.meta.url,
));
const defaultYearsDir = fileURLToPath(new URL('../years/', import.meta.url));

interface DictionaryOptions {
  xmlDir?: string;
  taxYear?: number;
  yearsDir?: string;
}

interface RawFact {
  '@path': string;
  Name?: string;
  BlockSubmissionOnTrue?: unknown;
}

// The native dictionary does not expose writability to JavaScript.
const writableTypesByDictionary = new WeakMap<FactDictionary, ReadonlyMap<string, string | null>>();
export interface KnockoutCheck {
  path: string;
  firesWhen: boolean;
  blockSubmission: boolean;
  category: 'tax-scope' | 'ui';
}

const knockoutChecksByDictionary = new WeakMap<FactDictionary, readonly KnockoutCheck[]>();
const dependenciesByDictionary = new WeakMap<FactDictionary, ReadonlyMap<string, readonly string[]>>();
const modulePathsByDictionary = new WeakMap<FactDictionary, readonly string[]>();

function collectDependencies(node: CompNodeConfigDigestWrapper, context: string, paths: Set<string>): void {
  if (node.typeName === 'Dependency' || node.typeName === 'Find' || node.typeName === 'Filter') {
    const path = posix.resolve(context, node.options.path);
    paths.add(path);
    if (node.typeName !== 'Dependency') context = `${path}/*`;
  }
  for (const child of node.children) collectDependencies(child, context, paths);
}

function xmlFiles(dir: string): string[] {
  return readdirSync(dir).filter((name) => name.endsWith('.xml')).sort();
}

function overlayFiles(dir: string, taxYear: TaxYear): string[] {
  let files: string[];
  try {
    files = xmlFiles(dir);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    files = [];
  }
  if (files.length === 0) {
    throw new Error(`No fact dictionary XML files for taxYear ${taxYear} in ${dir}`);
  }
  return files;
}

function checkOverlayPaths(path: string, base: RawFact[], overlay: RawFact[]): void {
  const basePaths = new Set(base.map((fact) => fact['@path']));
  const overlayPaths = new Set(overlay.map((fact) => fact['@path']));
  const missing = [...basePaths].filter((fact) => !overlayPaths.has(fact)).sort();
  const extra = [...overlayPaths].filter((fact) => !basePaths.has(fact)).sort();
  const differences = [
    missing.length ? `Missing fact paths: ${missing.join(', ')}` : '',
    extra.length ? `Extra fact paths: ${extra.join(', ')}` : '',
  ].filter(Boolean);
  if (differences.length) throw new Error(`${path}: ${differences.join('. ')}`);
}

// The default dictionary of a tax year is read-only after loading, so one process can reuse it.
// Callers with their own XML directories get a fresh load.
const defaultDictionaries = new Map<TaxYear, FactDictionary>();

export function loadDictionary(options: DictionaryOptions = {}): FactDictionary {
  const { xmlDir = defaultXmlDir, taxYear = DEFAULT_TAX_YEAR, yearsDir = defaultYearsDir } = options;
  const year = requireSupportedTaxYear(taxYear);
  if (xmlDir !== defaultXmlDir || yearsDir !== defaultYearsDir) return readDictionary(xmlDir, year, yearsDir);
  let dictionary = defaultDictionaries.get(year);
  if (!dictionary) {
    dictionary = readDictionary(xmlDir, year, yearsDir);
    defaultDictionaries.set(year, dictionary);
  }
  return dictionary;
}

function readDictionary(xmlDir: string, year: TaxYear, yearsDir: string): FactDictionary {
  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: '@',
    ignoreDeclaration: true,
    trimValues: true,
    parseAttributeValue: false,
  });

  const files = xmlFiles(xmlDir);
  if (files.length === 0) {
    throw new Error(`No fact dictionary XML files found in ${xmlDir}`);
  }

  const overlayDir = join(yearsDir, String(year));
  const replacements = new Set(year === DEFAULT_TAX_YEAR ? [] : overlayFiles(overlayDir, year));
  for (const name of replacements) {
    if (!files.includes(name)) throw new Error(`${join(overlayDir, name)}: no base module in ${xmlDir}`);
  }

  function readModule(path: string): RawFact[] {
    const xml = readFileSync(path, 'utf8');
    const validation = XMLValidator.validate(xml, { allowBooleanAttributes: true });
    if (validation !== true) {
      const { msg, line, col } = validation.err;
      throw new Error(`${path}:${line}:${col}: ${msg}`);
    }

    const module = parser.parse(xml).FactDictionaryModule;
    if (module === undefined) {
      throw new Error(`${path}: expected a FactDictionaryModule root element`);
    }

    const facts = ([] as RawFact[]).concat(module.Facts?.Fact ?? []);
    const paths = new Set<string>();
    for (const fact of facts) {
      const factPath = fact['@path'];
      if (!factPath) throw new Error(`${path}: expected a path attribute on Fact`);
      if (paths.has(factPath)) throw new Error(`${path}: duplicate fact path ${factPath}`);
      paths.add(factPath);
    }
    return facts;
  }

  const modulePaths: string[] = [];
  const rawFacts = files.flatMap((name) => {
    const basePath = join(xmlDir, name);
    const base = readModule(basePath);
    if (!replacements.has(name)) {
      modulePaths.push(basePath);
      return base;
    }
    const overlayPath = join(overlayDir, name);
    const overlay = readModule(overlayPath);
    checkOverlayPaths(overlayPath, base, overlay);
    modulePaths.push(overlayPath);
    return overlay;
  });

  const wrappedFacts = processFactsToDigestWrapper(rawFacts);
  const checks = new Map<string, Omit<KnockoutCheck, 'category'>>();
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

  const meta = new sfg.DigestMetaWrapper(String(year)).toNative();
  const facts = wrappedFacts.map(({ path, writable, derived, placeholder }) =>
    sfg.DigestNodeWrapperFactory.toNative(new sfg.DigestNodeWrapper(path, writable, derived, placeholder))
  );
  const config = sfg.FactDictionaryConfig.create(meta, facts);
  const dictionary: FactDictionary = sfg.FactDictionaryFactory.fromConfig(config);
  modulePathsByDictionary.set(dictionary, modulePaths);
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

  const scope = factDependencyClosure(dictionary, ['/flowIsKnockedOut']);
  const classified: KnockoutCheck[] = [...checks.values()].map((check) => ({
    ...check,
    category: scope.has(check.path) ? 'tax-scope' : 'ui',
  }));
  knockoutChecksByDictionary.set(dictionary, classified.sort((a, b) => a.path.localeCompare(b.path)));
  return dictionary;
}

export function getDictionaryModulePaths(dictionary: FactDictionary): readonly string[] {
  return modulePathsByDictionary.get(dictionary) ?? [];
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
