import { formatDate, formatNumber } from '../lib/text.js';
import { ALTERNATIVE, facetValuesOf, LANGUAGE, LINK, TEXT, TITLE } from './assets/scripts/register-rows.js';
import { matcherOf, normalize, toTerms } from './assets/scripts/search.js';
import { html } from './html.js';

/** Hosts of the addresses of an entry, as people also search by the name of a site. */
const hostsOf = ({ url, endpoints }) =>
  new Set([url, ...endpoints.map((endpoint) => endpoint.url)].map((address) => new URL(address).hostname));

/**
 * Filters of the catalog page for MCP servers. The names are used in addresses, and the labels
 * continue the sentence "Only MCP servers that".
 */
export const MCP_TRAITS = {
  'no-account': { label: 'work without an account', fits: ({ mcp }) => mcp.authentication !== 'required' },
  'read-only': { label: 'only read data', fits: ({ mcp }) => mcp.operations === 'read' },
  'self-hosted': { label: 'can run on your own server', fits: ({ mcp }) => mcp.deployment !== 'remote' },
  'open-source': { label: 'are open source', fits: ({ mcp }) => mcp.source_code === 'open' },
  official: { label: 'come from a public body', fits: ({ scope }) => scope !== 'community' },
};

const traitsOf = (entry) =>
  Object.keys(MCP_TRAITS).filter((name) => entry.mcp && MCP_TRAITS[name].fits(entry));

/** Names that mean the same as the one on the card, for the search on the catalog page. */
const otherNames = (entry) => [entry.name_et, ...entry.name_keywords].filter(Boolean).join(' ');

/** Everything that the search of the catalog looks at: what a card shows, and other words for the same. */
export const searchText = (entry, taxonomy) =>
  [
    entry.name,
    entry.org,
    entry.description,
    otherNames(entry),
    entry.id,
    ...entry.keywords,
    ...entry.source_names,
    taxonomy.kinds[entry.kind].label,
    taxonomy.statuses[entry.status].label,
    entry.date && formatDate(entry.date),
    taxonomy.sections[entry.section].label,
    taxonomy.scopes[entry.scope].label,
    ...entry.formats,
    ...hostsOf(entry),
  ]
    .filter(Boolean)
    .join(' ');

/** The entries that the catalog page shows for a query, out of the ones that its filters leave. */
export function findEntries(entries, taxonomy, query) {
  const texts = entries.map((entry) => normalize(searchText(entry, taxonomy)));
  const fits = matcherOf(texts, toTerms(query));
  return entries.filter((_, position) => fits(texts[position]));
}

const filterAttributes = (entry, taxonomy) =>
  html` data-entry="${entry.id}" data-type="${entry.kind}" data-topic="${entry.section}" data-status="${entry.status}" data-scope="${entry.scope}" data-date="${entry.date ?? ''}"${entry.mcp && html` data-traits="${traitsOf(entry).join(' ')}"`} data-connections="${entry.used_by.length + entry.parts.length}" data-names="${otherNames(entry)}" data-search="${searchText(entry, taxonomy)}"`;

/**
 * @param {{ entry: import('../lib/catalog.js').Entry, taxonomy: object, root: string, filterable?: boolean }} props
 *   A filterable card carries what the script of the catalog page filters, sorts and searches by.
 */
export function entryCard({ entry, taxonomy, root, filterable = false }) {
  return html`<li class="card"${filterable && filterAttributes(entry, taxonomy)}>
<p class="card__kind">${taxonomy.kinds[entry.kind].label}</p>
<h3 class="card__title"><a href="${root}catalog/${entry.id}/">${entry.name}</a></h3>
<p class="card__org">${entry.org}</p>
<p class="card__text">${entry.description}</p>
<p class="card__meta"><span>${taxonomy.statuses[entry.status].label}</span>${entry.date && html` <span>${formatDate(entry.date)}</span>`}</p>
</li>
`;
}

/** Width of the longest bar in percent. The rest of the row is left for the value. */
const LONGEST_BAR = 76;

/**
 * Ranked bars on one scale. Every row is a link, and the value is printed at the end of the bar.
 *
 * @param {{ label: string, value: number, href: string, meaning: string }[]} rows
 *   The meaning is the value in words, for people who do not see the bars.
 */
export function barList(rows) {
  const max = Math.max(...rows.map((row) => row.value));
  return html`<ol class="bars">
${rows.map(({ label, value, href, meaning }) => {
  const width = ((value / max) * LONGEST_BAR).toFixed(2);
  return html`<li><a class="bars__row" href="${href}">
<span class="bars__label">${label}</span>
<svg class="bars__plot" aria-hidden="true">${value > 0 && html`<rect width="${width}%" height="12" rx="4"/><rect width="4" height="12"/>`}<text x="${width}%" dx="${value > 0 ? 8 : 0}" y="10.5">${formatNumber(value)}</text></svg>
<span class="visually-hidden">${meaning}</span>
</a></li>
`;
})}</ol>`;
}

/** A row of a register index. Same markup as drawRow in assets/scripts/register.js. */
export function recordItem(row, index) {
  const values = facetValuesOf(row, index.facets);
  const language = row[LANGUAGE] && html` lang="${row[LANGUAGE]}"`;
  return html`<li class="record"><p class="record__title"${language}>${
    row[LINK] ? html`<a href="${index.baseUrl}${row[LINK]}">${row[TITLE]}</a>` : row[TITLE]
  }</p>${row[ALTERNATIVE] && html`<p class="record__alternative" lang="et">${row[ALTERNATIVE]}</p>`}${
    row[TEXT] && html`<p class="record__text">${row[TEXT]}</p>`
  }${(values.length > 0 || index.copyId) && html`<ul class="record__meta">${values.map((value) => html`<li>${value}</li>`)}</ul>`}</li>
`;
}

/**
 * Code with a copy button, which site.js adds. The button copies the text of the code. Code with markup
 * in it, such as a link with a hint for screen readers, names the text to copy in "copy".
 *
 * @param {unknown} code
 * @param {{ label?: string, copy?: string, id?: string }} [options]
 */
export const codeBlock = (code, { label, copy, id } = {}) =>
  html`<div class="code" data-copy${copy && html`="${copy}"`}>${label && html`<p class="code__label">${label}</p>`}<pre tabindex="0"><code${id && html` id="${id}"`}>${code}</code></pre></div>`;

/** Drop-down filter. @param {[string, string][]} options Values and labels. */
export const selectFilter = ({ name, label, all, options }) =>
  html`<label class="field"><span class="field__label">${label}</span>
<select name="${name}"><option value="">${all}</option>${options.map(([value, text]) => html`<option value="${value}">${text}</option>`)}</select></label>
`;
