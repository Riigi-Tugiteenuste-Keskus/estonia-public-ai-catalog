import path from 'node:path';
import { Ajv2020 } from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import {
  HIDDEN_CHARACTER,
  isOneSentence,
  isRealDate,
  lacksEncryption,
  MCP,
  problemOfAddress,
  problemOfType,
  todayInEstonia,
} from '../site/assets/scripts/entry.js';
import { loadReports, loadTaxonomy, readEntryFiles } from './catalog.js';
import { readJson } from './files.js';
import { mcpAddress } from './mcp.js';
import { fromRoot } from './paths.js';

export function createSchemaValidator(schema) {
  const ajv = new Ajv2020({ allErrors: true, allowUnionTypes: true });
  addFormats.default(ajv);
  const validate = ajv.compile(schema);
  return (value) => (validate(value) ? [] : validate.errors.map(describeSchemaError).filter(Boolean));
}

/** Words for a schema error. The rule that only MCP servers have the facts of one gets words of its own. */
function describeSchemaError({ instancePath, keyword, message, params }) {
  const field = instancePath.slice(1).replaceAll('/', '.') || 'entry';
  if (keyword === 'if') return null;
  if (keyword === 'false schema') return `${field}: belongs only to MCP servers`;
  if (keyword === 'required' && params.missingProperty === 'mcp') {
    return 'mcp: is missing, and every MCP server needs it';
  }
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

/** A word with letters of two alphabets. It can look like another word, with "а" in place of "a". */
const MIXED_ALPHABETS =
  /\p{Script=Latin}[\p{Script=Cyrillic}\p{Script=Greek}]|[\p{Script=Cyrillic}\p{Script=Greek}]\p{Script=Latin}/u;

const ADDRESS_IN_TEXT = /https?:\/\/[^\s"<>]+/gi;

/** Addresses that a text holds: the text itself in an address field, and any that a sentence names. */
const addressesIn = (place, text) =>
  /(?:^|\.)url$/.test(place)
    ? [text]
    : (text.match(ADDRESS_IN_TEXT) ?? []).map((address) => address.replace(/[.,;:!?)\]]+$/, ''));

function checkText(place, text) {
  const problems = [];
  if (text !== text.trim()) problems.push('has spaces at the start or end');
  if (HIDDEN_CHARACTER.test(text)) problems.push('has a line break or a character that cannot be seen');
  if (MIXED_ALPHABETS.test(text)) problems.push('has a word with letters of two alphabets');
  for (const address of addressesIn(place, text)) {
    const problem = problemOfAddress(address);
    if (problem) problems.push(address === text ? problem : `the address ${address} ${problem}`);
  }
  return problems.map((problem) => `${place}: ${problem}`);
}

/** Rules that JSON Schema cannot express. */
function checkEntry(entry, { section, file, sections, today }) {
  const problems = [];
  if (!sections.includes(section))
    problems.push(`folder "${section}" is not a section in data/taxonomy.json`);
  if (entry.id !== path.posix.basename(file, '.json'))
    problems.push(`id "${entry.id}" must equal the file name`);
  if (!entry.description.endsWith('.')) problems.push('description: must end with a full stop');
  if (!isOneSentence(entry.description)) problems.push('description: must be one sentence');
  if (entry.checked > today) problems.push('checked: is in the future');
  if (entry.date && !isRealDate(entry.date)) problems.push('date: is not a day in the calendar');
  if (entry.name_et === entry.name) problems.push('name_et: leave out when it equals name');
  for (const [position, endpoint] of entry.endpoints.entries()) {
    const problem = problemOfType(endpoint.type);
    if (problem) problems.push(`endpoints.${position}.type: ${problem}`);
    if (lacksEncryption(endpoint)) {
      problems.push(
        `endpoints.${position}.url: must start with https://, like every address of an MCP server`,
      );
    }
  }
  if (entry.endpoints.filter(({ type }) => type === MCP).length > 1) {
    problems.push('endpoints: must not have more than one address of an MCP server');
  }
  for (const [place, text] of textsIn(entry)) problems.push(...checkText(place, text));
  return problems;
}

/** Form in which names and identifiers are compared, so that a copy cannot hide in spaces or wide letters. */
const comparable = (text) => text.normalize('NFKC').toLowerCase().replace(/\s+/g, ' ');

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
      const value = comparable(entry[field]);
      if (values.has(value)) report(`${field} "${entry[field]}" is already used in ${values.get(value)}`);
      else values.set(value, file);
    }
  }
  return problems;
}

/** Texts of a report that are addresses, or that the site uses as the address of a link. */
const addressesOf = (report) =>
  textsIn(report).filter(
    ([place, text]) => /^https?:\/\//i.test(text) || /(?:^|\.)(?:url|source)$/.test(place),
  );

export function validateReports(ids, { portalMcp, eestiAi, comparison }) {
  const reports = [
    ['data/data-portal-mcp.json', portalMcp, [portalMcp.entry]],
    ['data/eesti-ai-2026.json', eestiAi, eestiAi.projects.map((project) => project.entry)],
    ['data/source-comparison.json', comparison, comparison.sources.flatMap((source) => source.entries)],
  ];
  return reports.flatMap(([file, report, entries]) => [
    ...entries.filter((id) => !ids.has(id)).map((id) => ({ file, message: `entry "${id}" does not exist` })),
    ...addressesOf(report)
      .map(([place, address]) => [place, problemOfAddress(address)])
      .filter(([, problem]) => problem)
      .map(([place, problem]) => ({ file, message: `${place}: ${problem}` })),
  ]);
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

/** The weekly check asks the servers of the type "mcp", so an MCP address in another entry has to be one of theirs. */
export function validateServers(entries) {
  const servers = new Set(entries.filter(({ kind }) => kind === 'mcp').map(mcpAddress));
  return entries
    .filter((entry) => mcpAddress(entry) && !servers.has(mcpAddress(entry)))
    .map(({ file }) => ({
      file,
      message: 'endpoints: the MCP address belongs to no MCP server of the catalog',
    }));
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
    problems.push(...validateRelations(entries), ...validateServers(entries));
    problems.push(...validateReports(new Set(entries.map((entry) => entry.id)), reports));
  }
  return { count: files.length, problems };
}
