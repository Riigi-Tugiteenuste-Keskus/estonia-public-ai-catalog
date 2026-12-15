import { normalize } from '../site/assets/scripts/search.js';
import { mcpAddress } from './mcp.js';

/**
 * A rule gives other words to the entries that it fits: by a word in the name or the description, by a
 * word in the organisation, or by the scope.
 *
 * @typedef {object} SearchRule
 * @property {string[]} [words] Words in the name or the description. A word ending in "*" is a start.
 * @property {string[]} [orgs] Words in the organisation.
 * @property {string[]} [scopes] Scopes of the entries.
 * @property {string[]} also Other words that people use for it.
 * @property {string[]} [except] Types that the rule leaves out.
 */

const unique = (values) => [...new Set(values)];

const LETTER_OR_DIGIT = /[\p{L}\p{N}]/u;
const WORD_END = /^(?:e?s)?(?![\p{L}\p{N}])/u;

/**
 * True when a normalized text has a word of a rule. A word counts as a whole, also in the plural, so that
 * "AI" does not fit "air quality". A word that ends in "*" is a start: "translat*" fits "translation".
 */
export function hasWord(text, word) {
  const isStart = word.endsWith('*');
  const term = normalize(isStart ? word.slice(0, -1) : word);
  for (let at = text.indexOf(term); at >= 0; at = text.indexOf(term, at + 1)) {
    const begins = at === 0 || !LETTER_OR_DIGIT.test(text[at - 1]);
    if (begins && (isStart || WORD_END.test(text.slice(at + term.length)))) return true;
  }
  return false;
}

const hasAny = (text, words = []) => words.some((word) => hasWord(text, word));

/** Estonian names of the organisations that a text names in English. A long name hides the shorter ones in it. */
function estonianNamesIn(text, organisations) {
  const longestFirst = Object.entries(organisations).sort(([, a], [, b]) => b.length - a.length);
  const found = [];
  let rest = text;
  for (const [estonian, english] of longestFirst) {
    if (!rest.includes(english)) continue;
    found.push(estonian);
    rest = rest.replaceAll(english, '');
  }
  return found;
}

/**
 * Other words under which people look for an entry, mostly in Estonian: the ones of the search rules,
 * and the Estonian names of its organisations. The ones that belong to its own name are also kept apart,
 * because the search puts them first.
 *
 * @param {{ kind: string, scope: string, name: string, org: string, description: string }} entry
 * @param {{ searchRules: SearchRule[], organisations: Record<string, string> }} context Organisations are
 *   English names by their Estonian ones.
 */
export function keywordsOf(entry, { searchRules, organisations }) {
  const [name, description, org] = [entry.name, entry.description, entry.org].map(normalize);
  const rules = searchRules.filter(({ except = [] }) => !except.includes(entry.kind));
  const wordsOf = (fits) => rules.filter(fits).flatMap(({ also }) => also);
  const ofName = wordsOf(({ words }) => hasAny(name, words));
  const others = wordsOf(
    ({ words, orgs, scopes = [] }) =>
      hasAny(description, words) || hasAny(org, orgs) || scopes.includes(entry.scope),
  );
  return {
    name_keywords: unique(ofName),
    keywords: unique([...ofName, ...others, ...estonianNamesIn(entry.org, organisations)]),
  };
}

/** Community MCP servers that use the data of one of the entries of a source, as in source-comparison.json. */
export const communityServersOf = (source, entries) =>
  entries
    .filter(({ kind, scope }) => kind === 'mcp' && scope === 'community')
    .filter(({ data_from }) => source.entries.some((id) => data_from.includes(id)))
    .map(({ id }) => id);

/** Identifiers of the entries that name this one in a field. */
const namedBy = (id, field, entries) =>
  entries.filter((entry) => entry[field]?.includes(id)).map((entry) => entry.id);

/**
 * The public part of a recorded server state, without the fingerprints. A record of another address says
 * nothing about the server that the entry names now.
 */
function checkOf(entry, checks) {
  const record = checks[entry.id];
  if (!record || record.url !== mcpAddress(entry)) return null;
  const { url, tools, wording, ...check } = record;
  return { ...check, ...(tools && { tools: Object.keys(tools) }) };
}

/**
 * Adds the fields that nobody has to write by hand, because they follow from other entries and files.
 * An entry is also found under the names and the keywords of the registers whose data it uses.
 *
 * @param {object[]} entries
 * @param {{ searchRules: SearchRule[], organisations: Record<string, string>, checks: Record<string, object> }} context
 */
export function enrich(entries, { checks, ...context }) {
  const own = new Map(
    entries.map((entry) => [entry.id, { name: entry.name, ...keywordsOf(entry, context) }]),
  );
  return entries.map((entry) => {
    const { keywords, name_keywords } = own.get(entry.id);
    // The validation reports identifiers that do not exist, and explains them better than an error here.
    const sources = (entry.data_from ?? []).filter((id) => own.has(id)).map((id) => own.get(id));
    const check = checkOf(entry, checks);
    return {
      ...entry,
      data_from: entry.data_from ?? [],
      used_by: namedBy(entry.id, 'data_from', entries),
      part_of: entry.part_of ?? [],
      parts: namedBy(entry.id, 'part_of', entries),
      keywords: unique([...keywords, ...sources.flatMap((source) => source.keywords)]),
      name_keywords,
      source_names: sources.map((source) => source.name),
      ...(check && { mcp_check: check }),
    };
  });
}
