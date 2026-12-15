import { MCP } from '../site/assets/scripts/entry.js';
import { normalize, startsWord } from '../site/assets/scripts/search.js';

/**
 * @typedef {object} SearchRule
 * @property {string[]} words Words that show what an entry is about.
 * @property {string[]} also Other words that people use for it.
 * @property {string[]} [except] Types that the rule leaves out.
 */

const unique = (values) => [...new Set(values)];

function synonymsOf(text, kind, searchRules) {
  const normalized = normalize(text);
  const fits = ({ words, except = [] }) =>
    !except.includes(kind) && words.some((word) => startsWord(normalized, normalize(word)));
  return searchRules.filter(fits).flatMap(({ also }) => also);
}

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
 * Other words under which people look for an entry, mostly in Estonian: what its name and description
 * are about, and the names of its organisations. The ones that belong to its own name are also kept
 * apart, because the search puts them first.
 *
 * @param {{ kind: string, name: string, org: string, description: string }} entry
 * @param {{ searchRules: SearchRule[], organisations: Record<string, string> }} context Organisations are
 *   English names by their Estonian ones.
 */
export function keywordsOf({ kind, name, org, description }, { searchRules, organisations }) {
  const ofName = unique(synonymsOf(name, kind, searchRules));
  const ofDescription = synonymsOf(description, kind, searchRules);
  return {
    name_keywords: ofName,
    keywords: unique([...ofName, ...ofDescription, ...estonianNamesIn(org, organisations)]),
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
 * The public part of a recorded server state, without the fingerprints of the tools. A record of another
 * address says nothing about the server that the entry names now.
 */
function checkOf({ id, endpoints }, checks) {
  if (!endpoints.some(({ type, url }) => type === MCP && url === checks[id]?.url)) return null;
  const { url, tools, ...check } = checks[id];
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
