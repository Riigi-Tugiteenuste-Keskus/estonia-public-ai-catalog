import { plural } from '../../lib/text.js';
import { entryCard, MCP_TRAITS, selectFilter } from '../components.js';
import { html } from '../html.js';
import { layout } from '../layout.js';

const ROOT = '../';

const labelled = (group) => Object.entries(group).map(([value, { label }]) => [value, label]);

export function renderCatalog({ entries, taxonomy }) {
  const used = new Set(entries.map((entry) => entry.status));
  const statuses = labelled(taxonomy.statuses).filter(([status]) => used.has(status));
  const kinds = Object.entries(taxonomy.kinds).map(([kind, { plural: label }]) => [kind, label]);

  const groups = Object.entries(taxonomy.sections).map(([section, { label, description }]) => {
    const items = entries.filter((entry) => entry.section === section);
    return html`<section class="group" data-group aria-labelledby="topic-${section}">
<header class="group__header">
<h2 id="topic-${section}">${label}</h2>
<p>${description}</p>
</header>
<ul class="cards">
${items.map((entry) => entryCard({ entry, taxonomy, root: ROOT, filterable: true }))}</ul>
</section>
`;
  });

  return layout({
    path: 'catalog/',
    title: 'Catalog',
    description: `${plural(entries.length, 'entry', 'entries')} on Estonian public-sector AI and data, with type, stage, sources and access terms.`,
    scripts: ['catalog.js'],
    showsAddress: true,
    content: html`<section class="tile tile--parchment tile--compact">
<h1>Catalog</h1>
<form class="filters" id="filters" role="search" aria-label="Filter the catalog">
<label class="visually-hidden" for="query">Search the catalog</label>
<input class="search" id="query" name="q" type="search" placeholder="Name, organisation or keyword" autocomplete="off">
<fieldset class="chips">
<legend class="visually-hidden">Type</legend>
<label class="chip"><input type="radio" name="type" value="" checked><span>All types</span></label>
${kinds.map(([kind, label]) => html`<label class="chip"><input type="radio" name="type" value="${kind}"><span>${label}</span></label>\n`)}</fieldset>
<fieldset class="chips" id="mcp-filters" disabled hidden>
<legend class="field__label">Only MCP servers that</legend>
${Object.entries(MCP_TRAITS).map(([name, { label }]) => html`<label class="chip"><input type="checkbox" name="${name}" value="1"><span>${label}</span></label>\n`)}</fieldset>
<div class="filters__row">
${selectFilter({ name: 'topic', label: 'Topic', all: 'All topics', options: labelled(taxonomy.sections) })}
${selectFilter({ name: 'status', label: 'Stage', all: 'All stages', options: statuses })}
${selectFilter({ name: 'scope', label: 'Scope', all: 'All scopes', options: labelled(taxonomy.scopes) })}
${selectFilter({
  name: 'order',
  label: 'Order',
  all: 'By topic',
  options: [
    ['name', 'A to Z'],
    ['date', 'Latest evidence first'],
  ],
})}
</div>
</form>
<div class="result-bar">
<p id="result-count" role="status">${plural(entries.length, 'entry', 'entries')}</p>
<button class="button button--pearl" id="clear" type="reset" form="filters" hidden>Clear filters</button>
</div>
</section>
<div class="listing" id="listing">
${groups}
<section class="group" id="flat-list" aria-labelledby="sorted" hidden><h2 class="visually-hidden" id="sorted">Sorted entries</h2><ul class="cards"></ul></section>
<p class="empty" id="no-results" hidden>Nothing matches these filters. <a href="${ROOT}contribute/">Add the missing entry</a> or clear the filters.</p>
</div>`,
  });
}
