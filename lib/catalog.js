import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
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
 * @property {{ type: string, url: string }[]} endpoints
 * @property {{ title: string, url: string }[]} sources
 * @property {string} section Name of the folder that holds the file.
 * @property {string} file Path of the file relative to the repository root.
 */

const ENTRIES_DIR = 'data/entries';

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
  const [taxonomy, files] = await Promise.all([loadTaxonomy(), readEntryFiles()]);
  const order = Object.keys(taxonomy.sections);
  const entries = files
    .map(({ section, file, text }) => {
      const { $schema, ...entry } = JSON.parse(text);
      return /** @type {Entry} */ ({ ...entry, section, file });
    })
    .sort((a, b) => order.indexOf(a.section) - order.indexOf(b.section) || byName(a, b));
  const checked = entries
    .map((entry) => entry.checked)
    .sort()
    .at(-1);
  return { taxonomy, entries, checked };
}

/** Structured data that the guides and the site share. */
export async function loadReports() {
  const [portalMcp, eestiAi, comparison] = await Promise.all([
    readJson(fromRoot('data', 'data-portal-mcp.json')),
    readJson(fromRoot('data', 'eesti-ai-2026.json')),
    readJson(fromRoot('data', 'source-comparison.json')),
  ]);
  return { portalMcp, eestiAi, comparison };
}

export async function loadRegisters() {
  const register = (name) => fromRoot('data', 'registers', name);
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
