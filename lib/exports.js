import { communityServersOf } from './enrich.js';
import { entryPageUrl, link, plain } from './markdown.js';
import { mcpAddress } from './mcp.js';
import { REPOSITORY_URL, REVISION, SITE_URL, TITLE, VERSION } from './repository.js';
import { countBy } from './text.js';

const countObject = (items, key) => Object.fromEntries(countBy(items, key));

/** Public form of an entry: the fields of the file and the ones that the build adds, without helpers of the search. */
export const toItem = ({ file, section, name_keywords, source_names, ...entry }) => ({
  ...entry,
  section,
  page: entryPageUrl(entry.id),
});

export function toCatalogJson({ entries, taxonomy, checked, portalMcp, eestiAi, comparison }) {
  return {
    metadata: {
      title: TITLE,
      version: VERSION,
      revision: REVISION,
      checked,
      language: 'en',
      country: 'EE',
      homepage: SITE_URL,
      repository: REPOSITORY_URL,
      schema: `${SITE_URL}schema/catalog.schema.json`,
      item_count: entries.length,
      counts: {
        kind: countObject(entries, (entry) => entry.kind),
        scope: countObject(entries, (entry) => entry.scope),
        status: countObject(entries, (entry) => entry.status),
        section: countObject(entries, (entry) => entry.section),
      },
      notes: [
        'Compiled from public sources. Components, services and programmes are separate items.',
        'date is the date of the cited event, data or source. checked is the date of the last comparison with the sources.',
        'scope "community" marks unofficial implementations.',
        'used_by and parts are the opposites of data_from and part_of. mcp_check is what an MCP server answered without a sign-in.',
      ],
    },
    labels: taxonomy,
    items: entries.map(toItem),
    data_portal_mcp: portalMcp,
    source_comparison: {
      ...comparison,
      sources: comparison.sources.map((source) => ({
        ...source,
        community_mcp: communityServersOf(source, entries),
      })),
    },
    eesti_ai: eestiAi,
  };
}

const CSV_COLUMNS = {
  id: (entry) => entry.id,
  name: (entry) => entry.name,
  name_et: (entry) => entry.name_et,
  org: (entry) => entry.org,
  kind: (entry) => entry.kind,
  scope: (entry) => entry.scope,
  status: (entry) => entry.status,
  section: (entry) => entry.section,
  date: (entry) => entry.date,
  checked: (entry) => entry.checked,
  description: (entry) => entry.description,
  evidence: (entry) => entry.evidence,
  access: (entry) => entry.access,
  license: (entry) => entry.license,
  formats: (entry) => entry.formats.join('; '),
  url: (entry) => entry.url,
  endpoints: (entry) => entry.endpoints.map(({ type, url }) => `${type}: ${url}`).join('; '),
  sources: (entry) => entry.sources.map(({ url }) => url).join('; '),
  page: (entry) => entryPageUrl(entry.id),
  mcp_deployment: (entry) => entry.mcp?.deployment,
  mcp_authentication: (entry) => entry.mcp?.authentication,
  mcp_operations: (entry) => entry.mcp?.operations,
  mcp_source_code: (entry) => entry.mcp?.source_code,
  mcp_price: (entry) => entry.mcp?.price,
  data_from: (entry) => entry.data_from.join('; '),
  part_of: (entry) => entry.part_of.join('; '),
};

/**
 * Places where a spreadsheet could read text as a formula. They are also inside a cell, because
 * spreadsheets with Estonian settings start a new cell at every semicolon.
 */
const FORMULA_START = /(^|[;,\t\r\n])([\s"]*)(?=[=+\-@])/g;

function csvCell(value) {
  const safe = String(value ?? '').replace(FORMULA_START, "$1$2'");
  return /[",\n\r]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

/** The byte order mark makes Excel read the file as UTF-8. */
export function toCsv({ entries }) {
  const columns = Object.entries(CSV_COLUMNS);
  const lines = [
    columns.map(([name]) => name),
    ...entries.map((entry) => columns.map(([, read]) => csvCell(read(entry)))),
  ];
  return `﻿${lines.map((line) => line.join(',')).join('\r\n')}\r\n`;
}

/** An index for language models, see https://llmstxt.org. */
export function toLlmsTxt({ entries, taxonomy, checked }, guides) {
  const servers = entries.filter((entry) => entry.kind === 'mcp');
  const sections = Object.entries(taxonomy.sections).map(([section, { label }]) => {
    const items = entries.filter((entry) => entry.section === section);
    const lines = items.map(
      (entry) =>
        `- ${link(entry.name, entryPageUrl(entry.id))}: ${plain(entry.description)} ${taxonomy.statuses[entry.status].label}.`,
    );
    return `## ${label}\n\n${lines.join('\n')}`;
  });
  return `# ${TITLE}

> MCP servers, AI agents, open data and AI projects of the Estonian public sector. ${entries.length} entries, checked by ${checked}. Compiled from public sources, not an official state register.

Use the complete data when you can: [catalog.json](${SITE_URL}catalog.json). For a single entry, add "entry.json" to the address of its page, for example [entry.json](${entryPageUrl('data-portal-mcp')}entry.json). The fields are described in the [data model](${SITE_URL}guides/data-model/). Servers and skills with the scope Community are not run by the owner of the data.

## MCP servers with a public address

${servers
  .filter(mcpAddress)
  .map((entry) => `- ${plain(entry.name)}: ${mcpAddress(entry)} (${taxonomy.scopes[entry.scope].label})`)
  .join('\n')}

## Guides

${guides.map((guide) => `- [${guide.title}](${SITE_URL}guides/${guide.slug}/)`).join('\n')}

${sections.join('\n\n')}
`;
}
