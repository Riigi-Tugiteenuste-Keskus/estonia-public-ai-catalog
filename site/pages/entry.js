import { editUrl, issueUrl } from '../../lib/repository.js';
import { formatDate, plural } from '../../lib/text.js';
import { entryCard } from '../components.js';
import { html } from '../html.js';
import { layout } from '../layout.js';

const ROOT = '../../';
const MORE = 3;

const hostOf = (url) => new URL(url).hostname.replace(/^www\./, '');

/**
 * Entries of the same topic: the ones that share most data with this one, and the one that follows it in
 * the catalog, so that every entry is linked from another.
 */
function moreOfTopic(entry, entries) {
  const topic = entries.filter((other) => other.section === entry.section);
  const index = topic.indexOf(entry);
  const [next, ...others] = [...topic.slice(index + 1), ...topic.slice(0, index)];
  const shared = (other) => other.data_from.filter((id) => entry.data_from.includes(id)).length;
  return [...others.sort((a, b) => shared(b) - shared(a)).slice(0, MORE - 1), next].filter(Boolean);
}

const RELATIONS = {
  part_of: 'Part of',
  parts: 'Its parts',
  data_from: 'Uses the data of',
  used_by: 'Its data is used by',
};

function relations(entry, { entries, taxonomy }) {
  const groups = Object.entries(RELATIONS).filter(([field]) => entry[field].length > 0);
  if (groups.length === 0) return null;
  const byId = new Map(entries.map((other) => [other.id, other]));
  const item = ({ id, name, kind, scope }) =>
    html`<li><a href="../${id}/">${name}</a> <span>${taxonomy.kinds[kind].label}, ${taxonomy.scopes[scope].label}</span></li>\n`;
  return html`<section aria-labelledby="relations">
<h2 id="relations">Connections</h2>
${groups.map(
  ([field, label]) => html`<h3 id="${field}">${label}</h3>
<ul class="relations" aria-labelledby="${field}">
${entry[field].map((id) => item(byId.get(id)))}</ul>
`,
)}</section>`;
}

const tools = ({ mcp_check: check }) =>
  check?.tools &&
  html`<section aria-labelledby="tools">
<h2 id="tools">Tools</h2>
<p>On ${formatDate(check.checked)} the server listed ${plural(check.tools.length, 'tool', 'tools')} to a client without an account.</p>
<ul class="tools">
${check.tools.map((name) => html`<li><code>${name}</code></li>\n`)}</ul>
</section>`;

const fact = (label, value) => html`<div><dt>${label}</dt><dd>${value}</dd></div>\n`;

const mcpFacts = (entry, { mcp }) =>
  entry.mcp &&
  Object.entries(entry.mcp).map(([name, value]) => fact(mcp[name].label, mcp[name].values[value].label));

export function renderEntry(entry, context) {
  const { entries, taxonomy } = context;
  const kind = taxonomy.kinds[entry.kind];
  const topic = taxonomy.sections[entry.section];
  const status = taxonomy.statuses[entry.status];
  const scope = taxonomy.scopes[entry.scope];

  return layout({
    path: `catalog/${entry.id}/`,
    title: entry.name,
    description: entry.description,
    trail: [
      ['catalog/', 'Catalog'],
      [`catalog/?topic=${entry.section}`, topic.label],
    ],
    structuredData: {
      '@type': 'CreativeWork',
      name: entry.name,
      alternateName: entry.name_et,
      description: entry.description,
      url: entry.url,
      creator: { '@type': 'Organization', name: entry.org },
      dateModified: entry.checked,
      keywords: entry.keywords,
    },
    content: html`<article>
<header class="tile tile--light tile--compact entry-header">
<p class="eyebrow">${kind.label}</p>
<h1>${entry.name}</h1>
${entry.name_et && html`<p class="entry-header__original" lang="et">${entry.name_et}</p>`}
<p class="lead">${entry.description}</p>
<p class="actions"><a class="button" href="${entry.url}">Open ${hostOf(entry.url)}</a> <a class="button button--ghost" href="${editUrl(entry.file)}">Edit this entry on GitHub</a></p>
</header>
<div class="tile tile--parchment tile--compact">
<div class="entry">
<div class="entry__main">
<section aria-labelledby="summary">
<h2 id="summary">In plain words</h2>
<p>${kind.description} ${status.description} ${scope.description}</p>
</section>
<section aria-labelledby="evidence">
<h2 id="evidence">What the sources confirm</h2>
<p>${entry.evidence}</p>
</section>
<section aria-labelledby="access">
<h2 id="access">Access and limits</h2>
<p>${entry.access ?? 'The sources do not describe access.'}</p>
</section>
${
  entry.endpoints.length > 0 &&
  html`<section aria-labelledby="endpoints">
<h2 id="endpoints">Technical addresses</h2>
<ul class="addresses">
${entry.endpoints.map(
  ({ type, url }) =>
    html`<li><p class="addresses__type">${type}</p><div class="code" data-copy><pre tabindex="0"><code><a href="${url}">${url}</a></code></pre></div></li>\n`,
)}</ul>
</section>`
}
${relations(entry, context)}
${tools(entry)}
<section aria-labelledby="sources">
<h2 id="sources">Sources</h2>
<ol class="sources">
${entry.sources.map(({ title, url }) => html`<li><a href="${url}">${title}</a> <span>${hostOf(url)}</span></li>\n`)}</ol>
</section>
</div>
<aside class="entry__facts card" aria-label="Facts">
<dl>
${fact('Responsible', entry.org)}
${fact('Type', kind.label)}
${fact('Stage', status.label)}
${fact('Scope', scope.label)}
${fact('Evidence dated', formatDate(entry.date))}
${fact('Checked', formatDate(entry.checked))}
${fact('Licence', entry.license ?? 'Not named by the sources')}
${entry.formats.length > 0 && fact('Formats', entry.formats.join(', '))}
${mcpFacts(entry, taxonomy)}
</dl>
<p class="entry__links"><a href="${issueUrl('update-entry', { title: `Update: ${entry.name}`, entry: entry.id })}">Report a change to this entry</a> <a href="entry.json">View this entry as JSON</a></p>
</aside>
</div>
</div>
<section class="tile tile--light tile--compact" aria-labelledby="more">
<h2 id="more">More in ${topic.label}</h2>
<ul class="cards cards--three">
${moreOfTopic(entry, entries).map((other) => entryCard({ entry: other, taxonomy, root: ROOT }))}</ul>
</section>
</article>`,
  });
}
