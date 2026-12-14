import path from 'node:path';
import { Ajv2020 } from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import { isOneSentence, MCP, todayInEstonia } from '../site/assets/scripts/entry.js';
import { loadReports, loadTaxonomy, readEntryFiles } from './catalog.js';
import { readJson } from './files.js';
import { fromRoot } from './paths.js';

/** Name of a host on the internet, as opposed to a number, "localhost" or a name in a local network. */
const PUBLIC_HOST = /[a-z0-9]\.(?!local$|internal$|localhost$)[a-z][a-z0-9-]*$/;

export function createSchemaValidator(schema) {
  const ajv = new Ajv2020({ allErrors: true, allowUnionTypes: true });
  addFormats.default(ajv);
  const validate = ajv.compile(schema);
  return (value) => (validate(value) ? [] : validate.errors.map(describeSchemaError));
}

function describeSchemaError({ instancePath, keyword, message, params }) {
  const field = instancePath.slice(1).replaceAll('/', '.') || 'entry';
  if (keyword === 'additionalProperties') return `unknown field "${params.additionalProperty}"`;
  if (keyword === 'enum') return `${field}: must be one of ${params.allowedValues.join(', ')}`;
  return `${field}: ${message}`;
}

/** Says what is wrong with an address that the schema lets through, or returns null. */
function problemOfAddress(address) {
  if (!URL.canParse(address)) return 'is not a complete address';
  const { hostname, username, password } = new URL(address);
  if (username || password) return 'must not have a user name or a password';
  return PUBLIC_HOST.test(hostname) ? null : 'must lead to a public host';
}

/** All texts in a value with their place, such as ["sources.0.title", "Guide"]. */
function textsIn(value, place = '') {
  if (typeof value === 'string') return [[place, value]];
  if (value === null || typeof value !== 'object') return [];
  return Object.entries(value).flatMap(([key, part]) => textsIn(part, place ? `${place}.${key}` : key));
}

/** Rules that JSON Schema cannot express. */
export function checkEntry(entry, { section, file, sections, today }) {
  const problems = [];
  if (!sections.includes(section))
    problems.push(`folder "${section}" is not a section in data/taxonomy.json`);
  if (entry.id !== path.posix.basename(file, '.json'))
    problems.push(`id "${entry.id}" must equal the file name`);
  if (!entry.description.endsWith('.')) problems.push('description: must end with a full stop');
  if (!isOneSentence(entry.description)) problems.push('description: must be one sentence');
  if (entry.checked > today) problems.push('checked: is in the future');
  if (entry.name_et === entry.name) problems.push('name_et: leave out when it equals name');
  for (const [position, { type }] of entry.endpoints.entries()) {
    if (type !== MCP && /\bmcp\b/i.test(type)) {
      problems.push(`endpoints.${position}.type: write "${MCP}" for the address of an MCP server`);
    }
  }
  for (const [place, text] of textsIn(entry)) {
    if (text !== text.trim()) problems.push(`${place}: has spaces at the start or end`);
    const problem = /(?:^|\.)url$/.test(place) && problemOfAddress(text);
    if (problem) problems.push(`${place}: ${problem}`);
  }
  return problems;
}

/**
 * Validates entry files and returns a list of { file, message }.
 *
 * @param {{ section: string, file: string, text: string }[]} files
 * @param {{ schema: object, taxonomy: object, today?: string }} context
 */
export function validateEntries(files, { schema, taxonomy, today = todayInEstonia() }) {
  const checkSchema = createSchemaValidator(schema);
  const sections = Object.keys(taxonomy.sections);
  const problems = [];
  const seen = { id: new Map(), name: new Map() };

  for (const { section, file, text } of files) {
    const report = (message) => problems.push({ file, message });
    let entry;
    try {
      entry = JSON.parse(text);
    } catch (error) {
      report(`not valid JSON: ${error.message}`);
      continue;
    }
    const schemaProblems = checkSchema(entry);
    if (schemaProblems.length > 0) {
      schemaProblems.forEach(report);
      continue;
    }
    checkEntry(entry, { section, file, sections, today }).forEach(report);
    for (const [field, values] of Object.entries(seen)) {
      const value = entry[field].toLowerCase();
      if (values.has(value)) report(`${field} "${entry[field]}" is already used in ${values.get(value)}`);
      else values.set(value, file);
    }
  }
  return problems;
}

/** Checks that reports point to existing entries. */
export function validateReferences(ids, { portalMcp, eestiAi, comparison }) {
  const references = [
    ['data/data-portal-mcp.json', [portalMcp.entry]],
    ['data/eesti-ai-2026.json', eestiAi.projects.map((project) => project.entry)],
    [
      'data/source-comparison.json',
      comparison.sources.flatMap((source) => [...source.entries, ...source.community_mcp]),
    ],
  ];
  return references.flatMap(([file, entries]) =>
    entries.filter((id) => !ids.has(id)).map((id) => ({ file, message: `entry "${id}" does not exist` })),
  );
}

/** Validates everything that people edit in this repository. */
export async function validateRepository() {
  const [schema, taxonomy, files, reports] = await Promise.all([
    readJson(fromRoot('schema', 'entry.schema.json')),
    loadTaxonomy(),
    readEntryFiles(),
    loadReports(),
  ]);
  const problems = validateEntries(files, { schema, taxonomy });
  if (problems.length === 0) {
    const ids = new Set(files.map(({ text }) => JSON.parse(text).id));
    problems.push(...validateReferences(ids, reports));
  }
  return { count: files.length, problems };
}
