import { communityServersOf } from './enrich.js';
import { mcpAddress } from './mcp.js';
import { SITE_URL } from './repository.js';
import { countBy, formatDate, formatNumber, plural } from './text.js';

const GENERATED_NOTE =
  '<!-- Generated from data/entries by "npm run generate". Edit the JSON files, not this page. -->';

const cell = (text) => String(text).replaceAll('|', '\\|').replace(/\s+/g, ' ').trim();

/** @param {string[]} header Column titles. A trailing colon aligns the column to the right. */
export function table(header, rows) {
  const titles = header.map((title) => title.replace(/:$/, ''));
  const rule = header.map((title) => (title.endsWith(':') ? '---:' : '---'));
  return [titles, rule, ...rows.map((row) => row.map(cell))]
    .map((row) => `| ${row.join(' | ')} |`)
    .join('\n');
}

/** Text of an entry as plain text in Markdown, where it can start no link, tag or formatting of its own. */
export const plain = (text) => text.replace(/[\\[\]<*`]/g, '\\$&');

/** Parentheses of an address are encoded, because they would end the link too early. */
export const link = (text, url) => `[${plain(text)}](${url.replaceAll('(', '%28').replaceAll(')', '%29')})`;

export const entryPageUrl = (id) => `${SITE_URL}catalog/${id}/`;

function listItem(entry, taxonomy) {
  const status = taxonomy.statuses[entry.status].label;
  const address = entry.kind === 'mcp' ? mcpAddress(entry) : null;
  return [
    `- ${link(entry.name, entry.url)} - ${plain(entry.description)}`,
    `${plain(entry.org)}. ${status}.`,
    address && `Address: \`${address}\`.`,
    link('Details', entryPageUrl(entry.id)),
  ]
    .filter(Boolean)
    .join(' ');
}

const inSection = (entries, section) => entries.filter((entry) => entry.section === section);

export function renderSectionPage(section, { entries, taxonomy, checked }) {
  const { label, description } = taxonomy.sections[section];
  const items = inSection(entries, section);
  return `${GENERATED_NOTE}

# ${label}

${description} ${plural(items.length, 'entry', 'entries')}, checked by ${formatDate(checked)}.

[All topics](README.md) | [Browse and filter](${SITE_URL}catalog/?topic=${section}) | [Add an entry](../CONTRIBUTING.md)

${items.map((entry) => listItem(entry, taxonomy)).join('\n')}
`;
}

export function renderIndexPage({ entries, taxonomy, checked }) {
  const sections = Object.entries(taxonomy.sections).map(([section, { label }]) => {
    const items = inSection(entries, section);
    return `## ${link(label, `${section}.md`)}

${items.map((entry) => `- ${link(entry.name, entry.url)} - ${plain(entry.description)}`).join('\n')}`;
  });
  return `${GENERATED_NOTE}

# All entries

${plural(entries.length, 'entry', 'entries')} in ${plural(sections.length, 'topic', 'topics')}, checked by ${formatDate(checked)}. Open a topic for organisations, status and details, or [browse and filter the catalog](${SITE_URL}catalog/).

${sections.join('\n\n')}
`;
}

function typeCounts({ entries, taxonomy }) {
  const counts = countBy(entries, (entry) => entry.kind);
  const kinds = Object.entries(taxonomy.kinds)
    .filter(([kind]) => counts.has(kind))
    .sort(([a], [b]) => counts.get(b) - counts.get(a));
  return table(
    ['Type', 'Entries:', 'What it covers'],
    kinds.map(([kind, { plural: label, description }]) => [
      link(label, `${SITE_URL}catalog/?type=${kind}`),
      counts.get(kind),
      description,
    ]),
  );
}

function topics({ entries, taxonomy }) {
  return table(
    ['Topic', 'Entries:', 'What it covers'],
    Object.entries(taxonomy.sections).map(([section, { label, description }]) => [
      link(label, `catalog/${section}.md`),
      inSection(entries, section).length,
      description,
    ]),
  );
}

function mcpServers({ entries, taxonomy }) {
  const scopes = Object.keys(taxonomy.scopes);
  const servers = entries
    .filter((entry) => entry.kind === 'mcp')
    .sort((a, b) => scopes.indexOf(a.scope) - scopes.indexOf(b.scope) || a.name.localeCompare(b.name, 'en'));
  return table(
    ['Server', 'Published by', 'Scope', 'Address', taxonomy.mcp.authentication.label, 'Stage'],
    servers.map((entry) => [
      link(entry.name, entryPageUrl(entry.id)),
      plain(entry.org),
      taxonomy.scopes[entry.scope].label,
      mcpAddress(entry) ? `\`${mcpAddress(entry)}\`` : link('See documentation', entry.url),
      taxonomy.mcp.authentication.values[entry.mcp.authentication].label,
      taxonomy.statuses[entry.status].label,
    ]),
  );
}

const TOOL_ACCESS = {
  public: 'Public',
  organization_read: 'Organisation, read',
  organization_write: 'Organisation, write',
};

const mcpTools = ({ portalMcp }) =>
  table(
    ['Tool', 'Access', 'Purpose'],
    portalMcp.tools.map((tool) => [`\`${tool.name}\``, TOOL_ACCESS[tool.access], tool.purpose]),
  );

/** Links from a guide to the files of entries. The site turns them into links to their pages. */
function entryLinks(ids, entries) {
  const byId = new Map(entries.map((entry) => [entry.id, entry]));
  return ids.map((id) => link(byId.get(id).name, `../${byId.get(id).file}`)).join(', ');
}

const mcpFacts = ({ taxonomy }) =>
  table(
    ['Field', 'Value', 'Meaning'],
    Object.entries(taxonomy.mcp).flatMap(([field, { values }]) =>
      Object.entries(values).map(([value, { description }]) => [`\`${field}\``, `\`${value}\``, description]),
    ),
  );

function sourceComparison({ comparison, entries }) {
  return table(
    ['Source', 'Official MCP server', 'Checked interface', 'Advice for agents', 'Entries'],
    comparison.sources.map((source) => [
      source.name,
      source.official_mcp === 'confirmed' ? 'Yes' : 'Not confirmed',
      source.interface,
      source.advice_for_agents,
      entryLinks(source.entries, entries),
    ]),
  );
}

const communityServers = ({ comparison, entries }) =>
  table(
    ['Source', 'Community MCP servers'],
    comparison.sources
      .map((source) => [source.name, entryLinks(communityServersOf(source, entries), entries)])
      .filter(([, links]) => links),
  );

function eestiAiProjects({ eestiAi, entries }) {
  return table(
    ['Project', '2026 plan, EUR:', 'Done by December 2026', 'Next step in the report', 'Source'],
    eestiAi.projects.map((project) => [
      entryLinks([project.entry], entries),
      formatNumber(project.planned_2026_eur),
      project.done,
      project.next_step,
      link(`Report, page ${project.report_page}`, `${eestiAi.source}#page=${project.report_page}`),
    ]),
  );
}

function registers({ registerCounts }) {
  const page = (register, text) => link(text, `${SITE_URL}registers/${register}/`);
  return [
    `- ${page('datasets', 'Datasets')} - ${formatNumber(registerCounts.datasets)} records of the Estonian data portal with English titles, licences and identifiers for MCP calls.`,
    `- ${page('ai-use-cases', 'AI use cases')} - ${formatNumber(registerCounts.ai_use_cases)} source records from Kratid.ee, Public Sector Tech Watch and AI Watch.`,
    `- ${page('data-services', 'Data services')}, ${page('usage-stories', 'usage stories')} and ${page('information-holders', 'information holders')} of the data portal.`,
  ].join('\n');
}

const lastChecked = ({ checked }) =>
  `Entries were last checked by ${formatDate(checked)}. Public interfaces were tested without signing in.`;

const BLOCKS = {
  typeCounts,
  topics,
  registers,
  lastChecked,
  mcpServers,
  mcpTools,
  mcpFacts,
  sourceComparison,
  communityServers,
  eestiAiProjects,
};

const GENERATED_BLOCK = /^(<!-- generated:(\w+) -->)$[\s\S]*?^(<!-- \/generated:\2 -->)$/gm;

/**
 * The part of a file that "npm run generate" writes: all of a list in catalog/, and the blocks elsewhere.
 * A change of this part by hand is one that the next run would undo.
 */
export const generatedPartOf = (file, text) =>
  file.startsWith('catalog/') ? text : (text.match(GENERATED_BLOCK) ?? []).join('\n');

/**
 * Refreshes every block between the lines "<!-- generated:name -->" and "<!-- /generated:name -->".
 *
 * @param {string} text Markdown with zero or more generated blocks.
 * @param {object} context Catalog and reports.
 */
export function fillGeneratedBlocks(text, context) {
  const [single] = text.replace(GENERATED_BLOCK, '').match(/^<!-- \/?generated:.*$/m) ?? [];
  if (single) throw new Error(`The line "${single}" has no matching line of a generated block`);
  return text.replace(GENERATED_BLOCK, (_, start, name, end) => {
    if (!Object.hasOwn(BLOCKS, name)) throw new Error(`Unknown generated block "${name}"`);
    return `${start}\n\n${BLOCKS[name](context)}\n\n${end}`;
  });
}
