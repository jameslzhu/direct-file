import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { XMLParser } from 'fast-xml-parser';
import { factDependencyClosure } from '../src/closure.js';
import { defaultXmlDir, getKnockoutChecks, loadDictionary } from '../src/dictionary.js';
import { DEFAULT_TAX_YEAR, SUPPORTED_TAX_YEARS } from '../src/taxYear.js';

const categories = ['rate-schedule', 'standard-deduction', 'hsa', 'payroll', 'credit', 'date', 'other'] as const;
const overlayYears = SUPPORTED_TAX_YEARS.filter((year) => year !== DEFAULT_TAX_YEAR);
type Category = typeof categories[number];
type LiteralType = 'Dollar' | 'Rational' | 'Int' | 'Day';

interface Literal {
  file: string;
  line: number;
  path: string;
  tag: LiteralType;
  value: string;
}

interface XmlNode {
  ':@'?: { '@path'?: string };
  '#text'?: string;
  [tag: string]: unknown;
}

interface StaleFact {
  line: number;
  path: string;
  status: string;
}

function isYearDependentUnmigrated({ file, path, value }: Literal): boolean {
  return (file === 'educatorAdjustment.xml' && value === '300') ||
    (file === 'studentLoanAdjustment.xml' && /^\/(studentLoanPhaseOut|maxIncomeFor.*StudentLoanInterestDeduction)/.test(path)) ||
    (file === 'ctcOdc.xml' && path === '/maxCtcAmount') ||
    (file === 'saversCredits.xml' && /^\/(maxIncomeLimitFor|saversCreditAgiLimitFor)/.test(path));
}

function category({ file, path, tag }: Literal): Category {
  if (tag === 'Day' || path === '/taxYear') return 'date';
  if (file === 'standardDeduction.xml' || /standardDeduction/i.test(path)) return 'standard-deduction';
  if (/Hsa/i.test(path) || file === 'hsa.xml') return 'hsa';
  if (/Oasdi|Medicare|Fica/i.test(path)) return 'payroll';
  if (/credit/i.test(path) || /^(cdcc|ctcOdc|eitc|ptc|saversCredits|elderlyAndDisabled)\.xml$/.test(file)) return 'credit';
  if (/ordinaryRate|ordinaryTaxOn|roundedTaxableIncome|qdcg|sdtw|tentativeTaxFromTaxableIncome/i.test(path)) return 'rate-schedule';
  return 'other';
}

function inspectModule(file: string, xml: string) {
  // The parser supplies the tree and values. Match opening tags in source order for line numbers.
  const positions = (function* () {
    let line = 1;
    let previous = 0;
    for (const match of xml.matchAll(/<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>|<\?[\s\S]*?\?>|<(Fact|Dollar|Rational|Int|Day)(?=[\s/>])/g)) {
      if (!match[1]) continue;
      line += xml.slice(previous, match.index).split('\n').length - 1;
      previous = match.index;
      yield { tag: match[1], line };
    }
  })();

  const parser = new XMLParser({
    preserveOrder: true,
    ignoreAttributes: false,
    attributeNamePrefix: '@',
    parseTagValue: false,
  });
  const literals: Literal[] = [];
  const staleFacts: StaleFact[] = [];

  function visit(nodes: XmlNode[], path?: string): void {
    for (const node of nodes) {
      const tag = Object.keys(node)[0];
      const children = node[tag];
      if (!Array.isArray(children)) continue;
      if (tag === 'Fact' || tag === 'Dollar' || tag === 'Rational' || tag === 'Int' || tag === 'Day') {
        const position = positions.next().value;
        if (!position || position.tag !== tag) throw new Error(`Could not locate <${tag}> in ${file}`);
        if (tag === 'Fact') {
          const factPath = node[':@']?.['@path'];
          const description = children.find((child: XmlNode) => 'Description' in child)?.Description as XmlNode[] | undefined;
          const status = description?.map((part) => part['#text'] ?? '').join('').match(/STALE:[^\r\n]*/)?.[0].trim();
          if (factPath && status) {
            staleFacts.push({ line: position.line, path: factPath, status });
          }
          visit(children, factPath);
          continue;
        }
        const value = children.map((child: XmlNode) => child['#text'] ?? '').join('');
        // Empty elements declare a type. A rational is zero when its numerator is zero.
        if (path && value && (tag === 'Day' || Number(value.split('/')[0]) !== 0)) {
          literals.push({ file, line: position.line, path, tag, value });
        }
      }
      visit(children, path);
    }
  }

  visit(parser.parse(xml));
  if (!positions.next().done) throw new Error(`Could not locate all parsed tags in ${file}`);
  return { literals, staleFacts };
}

export function literalsInFile(file: string, xml: string): Literal[] {
  return inspectModule(file, xml).literals;
}

export function renderConstantsInventory(xmlDir = defaultXmlDir): string {
  const dictionary = loadDictionary({ xmlDir });
  const closure = factDependencyClosure(dictionary, [
    '/totalTax',
    '/flowIsKnockedOut',
    // Outputs reported to the owner beyond total tax (estimated-tax safe harbor, carryovers).
    '/form2210PenaltyApplies',
    '/taxForNextYearForm2210Line8',
    ...getKnockoutChecks(dictionary).map(({ path }) => path),
  ]);
  const literals = readdirSync(xmlDir).filter((file) => file.endsWith('.xml')).sort()
    .flatMap((file) => literalsInFile(file, readFileSync(join(xmlDir, file), 'utf8')));

  const lines = [
    '# M2 constants inventory',
    '',
    'Generated from the base tax XML. The static dependency closure covers `/totalTax`, `/flowIsKnockedOut`, and the engine’s knockout checks, including submission blockers and alternate formula branches.',
    '',
  ];
  for (const group of categories) {
    lines.push(`## ${group}`, '', '| Location | Fact | Type | Value | In closure |', '|---|---|---|---|---|');
    for (const literal of literals.filter((entry) => category(entry) === group)) {
      const { file, line, path, tag, value } = literal;
      const source = `../../direct-file/backend/src/main/resources/tax/${file}#L${line}`;
      const status = isYearDependentUnmigrated(literal) ? ' — year-dependent, not migrated' : '';
      lines.push(`| [${file}:${line}](${source}) | \`${path}\`${status} | ${tag} | \`${value}\` | ${closure.has(path) ? 'Yes' : 'No'} |`);
    }
    lines.push('');
  }
  for (const year of overlayYears) {
    const module = `${year}/yearConstants.xml`;
    const constants = new URL(`../years/${module}`, import.meta.url);
    const { staleFacts } = inspectModule(module, readFileSync(constants, 'utf8'));
    lines.push(`## TY${year} stale facts`, '', '| Location | Fact | Status |', '|---|---|---|');
    for (const { line, path, status } of staleFacts) {
      const source = `../../engine/years/${module}#L${line}`;
      lines.push(`| [yearConstants.xml:${line}](${source}) | \`${path}\` | ${status} |`);
    }
    lines.push('');
  }
  return lines.join('\n');
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.stdout.write(renderConstantsInventory());
}
