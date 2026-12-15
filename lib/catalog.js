import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { enrich } from './enrich.js';
import { readJson, readJsonLines } from './files.js';
import { fromRoot } from './paths.js';

/**
 * @typedef {object} Entry
 * @property {string} id
 * @property {string} name
 * @property {string} [name_et]
 * @property {string} org
 * @property {string} kind
 * @property {string} scope
 * @property {string} status
 * @property {string | null} date
 * @property {string} checked
 * @property {string} url
 * @property {string} description
 * @property {string} evidence
 * @property {string | null} access
 * @property {string | null} license
 * @property {string[]} formats
 * @property {Record<'deployment' | 'authentication' | 'operations' | 'source_code' | 'price', string>} [mcp]
 * @property {{ type: string, url: string }[]} endpoints
 * @property {string[]} data_from Identifiers of the entries whose data this one uses.
 * @property {string[]} part_of Identifiers of the larger systems or programmes.
 * @property {{ title: string, url: string }[]} sources
 * @property {string} section Name of the folder that holds the file.
 * @property {string} file Path of the file relative to the repository root.
 * @property {string[]} used_by Added by enrich.js, like the fields below. The opposite of data_from.
 * @property {string[]} parts The opposite of part_of.
 * @property {string[]} keywords Other words for a search, mostly in Estonian.
 * @property {string[]} name_keywords The ones that mean the same as a word in the name.
 * @property {string[]} source_names Names of the entries in data_from.
 * @property {import('./mcp.js').ServerState & { checked: string, tools?: string[] }} [mcp_check]
 */

const ENTRIES_DIR = 'data/entries';

export const MCP_CHECKS = 'data/mcp-checks.json';

export const loadTaxonomy = () => readJson(fromRoot('data', 'taxonomy.json'));

/** Lists entry files as { section, file, text }. Parsing is left to the caller. */
export async function readEntryFiles() {
  const root = fromRoot(ENTRIES_DIR);
  const files = await readdir(root, { recursive: true });
  return Promise.all(
    files
      .filter((file) => file.endsWith('.json'))
      .sort()
      .map(async (file) => {
        const relative = file.split(path.sep).join('/');
        return {
          section: path.posix.dirname(relative),
          file: `${ENTRIES_DIR}/${relative}`,
          text: await readFile(path.join(root, file), 'utf8'),
        };
      }),
  );
}

const byName = (a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' });

/** Loads all entries in section order, and alphabetically within a section. */
export async function loadCatalog() {
  const [taxonomy, files, searchRules, organisations, checks] = await Promise.all([
    loadTaxonomy(),
    readEntryFiles(),
    readJson(fromRoot('data', 'search-terms.json')),
    readJson(fromRoot('data', 'organisations.json')),
    readJson(fromRoot(MCP_CHECKS)),
  ]);
  const order = Object.keys(taxonomy.sections);
  const written = files
    .map(({ section, file, text }) => {
      const { $schema, ...entry } = JSON.parse(text);
      return /** @type {Entry} */ ({ ...entry, section, file });
    })
    .sort((a, b) => order.indexOf(a.section) - order.indexOf(b.section) || byName(a, b));
  const entries = enrich(written, { searchRules, organisations, checks });
  const checked = entries
    .map((entry) => entry.checked)
    .sort()
    .at(-1);
  return { taxonomy, entries, checked };
}

export async function loadReports() {
  const [portalMcp, eestiAi, comparison] = await Promise.all([
    readJson(fromRoot('data', 'data-portal-mcp.json')),
    readJson(fromRoot('data', 'eesti-ai-2026.json')),
    readJson(fromRoot('data', 'source-comparison.json')),
  ]);
  return { portalMcp, eestiAi, comparison };
}

const register = (name) => fromRoot('data', 'registers', name);

/** Number of records in every register. The large registers themselves are not read for it. */
export async function loadRegisterCounts() {
  const [snapshot, aiUseCases] = await Promise.all([
    readJson(register('snapshot.json')),
    readJson(register('ai-use-cases.json')),
  ]);
  return { ...snapshot.records, ai_use_cases: aiUseCases.length };
}

export async function loadRegisters() {
  const [datasets, dataServices, informationHolders, usageStories, aiUseCases, snapshot] = await Promise.all([
    readJsonLines(register('datasets.jsonl')),
    readJson(register('data-services.json')),
    readJson(register('information-holders.json')),
    readJson(register('usage-stories.json')),
    readJson(register('ai-use-cases.json')),
    readJson(register('snapshot.json')),
  ]);
  return { datasets, dataServices, informationHolders, usageStories, aiUseCases, snapshot };
}
