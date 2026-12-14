import { editUrl, issueUrl, viewUrl } from '../../lib/repository.js';
import { formatDate } from '../../lib/text.js';
import { entryCard } from '../components.js';
import { html } from '../html.js';
import { layout } from '../layout.js';

const ROOT = '../../';
const RELATED = 3;

const hostOf = (url) => new URL(url).hostname.replace(/^www\./, '');

/** Entries of the same topic that follow this one, so that every entry is linked from others. */
function relatedEntries(entry, entries) {
  const topic = entries.filter((other) => other.section === entry.section);
  const index = topic.indexOf(entry);
  return [...topic.slice(index + 1), ...topic.slice(0, index)].slice(0, RELATED);
}

const fact = (label, value) => html`<div><dt>${label}</dt><dd>${value}</dd></div>\n`;

export function renderEntry(entry, { entries, taxonomy }) {
  const kind = taxonomy.kinds[entry.kind];
  const topic = taxonomy.sections[entry.section];
  const status = taxonomy.statuses[entry.status];
  const scope = taxonomy.scopes[entry.scope];
  const related = relatedEntries(entry, entries);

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
</dl>
<p class="entry__links"><a href="${issueUrl('update-entry', { title: `Update: ${entry.name}`, entry: entry.id })}">Report a change to this entry</a> <a href="${viewUrl(entry.file)}">View this entry as JSON</a></p>
</aside>
</div>
</div>
<section class="tile tile--light tile--compact" aria-labelledby="related">
<h2 id="related">More in ${topic.label}</h2>
<ul class="cards cards--three">
${related.map((other) => entryCard({ entry: other, taxonomy, root: ROOT }))}</ul>
</section>
</article>`,
  });
}
