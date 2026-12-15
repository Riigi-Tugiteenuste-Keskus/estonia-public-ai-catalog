import path from 'node:path';
import { Ajv2020 } from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import {
  isOneSentence,
  isRealDate,
  MCP,
  problemOfAddress,
  todayInEstonia,
} from '../site/assets/scripts/entry.js';
import { loadReports, loadTaxonomy, readEntryFiles } from './catalog.js';
import { readJson } from './files.js';
import { fromRoot } from './paths.js';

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
  if (entry.date && !isRealDate(entry.date)) problems.push('date: is not a day in the calendar');
  if (entry.kind === 'mcp' && !entry.mcp) problems.push('mcp: is missing, and every MCP server needs it');
  if (entry.kind !== 'mcp' && entry.mcp) problems.push('mcp: belongs only to MCP servers');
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

export function validateReferences(ids, { portalMcp, eestiAi, comparison }) {
  const references = [
    ['data/data-portal-mcp.json', [portalMcp.entry]],
    ['data/eesti-ai-2026.json', eestiAi.projects.map((project) => project.entry)],
    ['data/source-comparison.json', comparison.sources.flatMap((source) => source.entries)],
  ];
  return references.flatMap(([file, entries]) =>
    entries.filter((id) => !ids.has(id)).map((id) => ({ file, message: `entry "${id}" does not exist` })),
  );
}

/** Identifiers of everything that an entry is a part of, directly or through others. */
function wholesOf(entry, byId, found = new Set()) {
  for (const id of entry?.part_of ?? []) {
    if (found.has(id)) continue;
    found.add(id);
    wholesOf(byId.get(id), byId, found);
  }
  return found;
}

export function validateRelations(entries) {
  const byId = new Map(entries.map((entry) => [entry.id, entry]));
  return entries.flatMap((entry) => {
    const messages = ['data_from', 'part_of'].flatMap((field) =>
      (entry[field] ?? [])
        .filter((id) => !byId.has(id))
        .map((id) => `${field}: entry "${id}" does not exist`),
    );
    if (entry.data_from?.includes(entry.id)) messages.push('data_from: names the entry itself');
    if (wholesOf(entry, byId).has(entry.id)) messages.push('part_of: leads back to the entry itself');
    return messages.map((message) => ({ file: entry.file, message }));
  });
}

export async function validateRepository() {
  const [schema, taxonomy, files, reports] = await Promise.all([
    readJson(fromRoot('schema', 'entry.schema.json')),
    loadTaxonomy(),
    readEntryFiles(),
    loadReports(),
  ]);
  const problems = validateEntries(files, { schema, taxonomy });
  if (problems.length === 0) {
    const entries = files.map(({ file, text }) => ({ ...JSON.parse(text), file }));
    problems.push(...validateRelations(entries));
    problems.push(...validateReferences(new Set(entries.map((entry) => entry.id)), reports));
  }
  return { count: files.length, problems };
}
