import { MCP } from '../site/assets/scripts/entry.js';
import { communityServersOf } from './enrich.js';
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

/** Parentheses of an address are encoded, because they would end the link too early. */
const link = (text, url) =>
  `[${text.replace(/([[\]])/g, '\\$1')}](${url.replaceAll('(', '%28').replaceAll(')', '%29')})`;

export const entryPageUrl = (id) => `${SITE_URL}catalog/${id}/`;

export const mcpAddress = (entry) => entry.endpoints.find((endpoint) => endpoint.type === MCP)?.url ?? null;

function listItem(entry, taxonomy) {
  const status = taxonomy.statuses[entry.status].label;
  const address = entry.kind === 'mcp' ? mcpAddress(entry) : null;
  return [
    `- ${link(entry.name, entry.url)} - ${entry.description}`,
    `${entry.org}. ${status}.`,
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

${items.map((entry) => `- ${link(entry.name, entry.url)} - ${entry.description}`).join('\n')}`;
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
      entry.org,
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

const BLOCKS = {
  typeCounts,
  topics,
  mcpServers,
  mcpTools,
  mcpFacts,
  sourceComparison,
  communityServers,
  eestiAiProjects,
};

/**
 * Refreshes every block between the lines "<!-- generated:name -->" and "<!-- /generated:name -->".
 *
 * @param {string} text Markdown with zero or more generated blocks.
 * @param {object} context Catalog and reports.
 */
export function fillGeneratedBlocks(text, context) {
  return text.replace(
    /^(<!-- generated:(\w+) -->)$[\s\S]*?^(<!-- \/generated:\2 -->)$/gm,
    (_, start, name, end) => {
      if (!Object.hasOwn(BLOCKS, name)) throw new Error(`Unknown generated block "${name}"`);
      return `${start}\n\n${BLOCKS[name](context)}\n\n${end}`;
    },
  );
}
