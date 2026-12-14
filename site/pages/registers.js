import { viewUrl } from '../../lib/repository.js';
import { formatDate, formatNumber } from '../../lib/text.js';
import { BATCH } from '../assets/scripts/register-rows.js';
import { recordItem, selectFilter } from '../components.js';
import { html } from '../html.js';
import { layout } from '../layout.js';
import { REGISTERS } from '../register-index.js';

export function renderRegistersOverview({ registers }) {
  return layout({
    path: 'registers/',
    title: 'Registers',
    description: 'Searchable snapshots of the Estonian data portal and of public registers of AI use cases.',
    content: html`<section class="tile tile--parchment tile--compact">
<h1>Registers</h1>
<p class="lead">Snapshots of public registers, taken on ${formatDate(registers.snapshot.taken)}. The source of each record is the authority.</p>
<ul class="cards">
${Object.entries(REGISTERS).map(
  ([name, register]) => html`<li class="card card--topic">
<h2 class="card__title"><a href="${register.slug}/">${register.title}</a></h2>
<p class="card__text">${register.summary}</p>
<p class="card__meta"><span>${formatNumber(registers[name].length)} ${register.noun}</span></p>
</li>
`,
)}</ul>
</section>`,
  });
}

export function renderRegister(register, index) {
  const filters = index.facets.filter((facet) => facet.all && facet.values.length > 1);
  return layout({
    path: `registers/${register.slug}/`,
    title: register.title,
    description: `${formatNumber(index.rows.length)} ${register.noun}. ${register.summary}`,
    trail: [['registers/', 'Registers']],
    scripts: ['register.js'],
    content: html`<section class="tile tile--parchment tile--compact">
<h1>${register.title}</h1>
<p class="lead lead--small">${register.summary}</p>
<p class="actions"><a href="../../guides/${register.guide}/">About this register</a> <a href="../${register.file}">Download this register</a></p>
<form class="filters" id="filters" role="search" aria-label="Filter ${register.noun}">
<label class="visually-hidden" for="query">Search ${register.noun}</label>
<input class="search" id="query" name="q" type="search" placeholder="Search in English or Estonian" autocomplete="off">
<div class="filters__row">
${filters.map(({ name, label, all, values, counts }) =>
  selectFilter({
    name,
    label,
    all,
    options: values.map((value, position) => [value, `${value} (${formatNumber(counts[position])})`]),
  }),
)}</div>
</form>
<div class="result-bar">
<p id="result-count" role="status">Loading ${formatNumber(index.rows.length)} ${register.noun}</p>
<button class="button button--pearl" id="clear" type="reset" form="filters" hidden>Clear filters</button>
</div>
</section>
<div class="listing">
<ol class="records" id="records" data-index="index.json">
${index.rows.slice(0, BATCH).map((row) => recordItem(row, index))}</ol>
<p class="empty" id="no-results" hidden>Nothing matches these filters.</p>
<p class="actions"><button class="button button--ghost" id="more" type="button" hidden>Show more</button></p>
<noscript><p class="empty">This page shows the first ${BATCH} records. Searching needs JavaScript. The complete register is in <a href="${viewUrl(`data/registers/${register.file}`)}">the repository</a>.</p></noscript>
</div>`,
  });
}
