import { mcpAddress } from '../../lib/mcp.js';
import { issueUrl, REPOSITORY_URL, SITE_URL, TITLE } from '../../lib/repository.js';
import { countBy, formatDate, formatNumber, plural } from '../../lib/text.js';
import { normalize } from '../assets/scripts/search.js';
import { barList, codeBlock, findEntries } from '../components.js';
import { html, raw } from '../html.js';
import { layout } from '../layout.js';

const DESCRIPTION = 'MCP servers, AI agents, open data and AI projects of the Estonian public sector.';

const connectCommands = (address) => ({
  'Claude Code': `claude mcp add --transport http --scope user andmete-portaal ${address}`,
  Codex: `codex mcp add andmete-portaal --url ${address}`,
});

/** Cities with entries of their own. The style sheet places the links on the map. */
const CITIES = ['Tallinn', 'Tartu', 'Pärnu'];

const share = (value, total) => `${Math.round((100 * value) / total)}%`;

function hero({ entries, taxonomy, map }) {
  const local = entries.filter((entry) => entry.section === 'local-government');
  const cities = CITIES.map((city) => {
    const count = findEntries(local, taxonomy, city).length;
    return html`<li class="map-link map-link--${normalize(city)}"><a href="catalog/?topic=local-government&amp;q=${encodeURIComponent(city)}">${city} <span>${count}<span class="visually-hidden"> ${count === 1 ? 'entry' : 'entries'}</span></span></a></li>\n`;
  });
  return html`<section class="tile tile--light hero">
<h1>${TITLE}</h1>
<p class="lead">${DESCRIPTION}</p>
<form class="hero__search" action="catalog/" role="search">
<label class="visually-hidden" for="hero-query">Search the catalog</label>
<input class="search" id="hero-query" name="q" type="search" placeholder="Search ${entries.length} entries" autocomplete="off">
<button class="button" type="submit">Search</button>
</form>
<p class="actions"><a href="catalog/">Browse all entries</a> <a href="guides/data-portal-mcp/">Connect an AI client</a></p>
<div class="map-frame">
${raw(map)}
<ul aria-label="Entries of cities">
${cities}</ul>
</div>
</section>`;
}

function connect({ entries, reports }) {
  const { tools, entry } = reports.portalMcp;
  const address = mcpAddress(entries.find(({ id }) => id === entry));
  const open = tools.filter((tool) => tool.access === 'public').length;
  const servers = entries.filter((entry) => entry.kind === 'mcp').length;
  return html`<section class="tile tile--dark" aria-labelledby="connect">
<h2 id="connect">Ask the Estonian data portal from your AI client</h2>
<p class="lead">The portal runs an official MCP server. Of its ${tools.length} tools, ${open} are public and need no account or key.</p>
<div class="stack">
${Object.entries(connectCommands(address)).map(([client, command]) => codeBlock(command, { label: client }))}
</div>
<p class="actions"><a class="button" href="guides/data-portal-mcp/">Read the MCP guide</a> <a class="button button--ghost" href="catalog/?type=mcp">All ${servers} MCP servers</a></p>
</section>`;
}

function topics({ entries, taxonomy }) {
  const counts = countBy(entries, (entry) => entry.section);
  return html`<section class="tile tile--parchment" aria-labelledby="topics">
<h2 id="topics">Browse by topic</h2>
<ul class="cards">
${Object.entries(taxonomy.sections).map(
  ([section, { label, description }]) => html`<li class="card card--topic">
<h3 class="card__title"><a href="catalog/?topic=${section}">${label}</a></h3>
<p class="card__text">${description}</p>
<p class="card__meta"><span>${plural(counts.get(section) ?? 0, 'entry', 'entries')}</span></p>
</li>
`,
)}</ul>
</section>`;
}

function overview({ entries, taxonomy }) {
  const ranked = (field, labels, parameter) =>
    [...countBy(entries, (entry) => entry[field])]
      .sort((a, b) => b[1] - a[1])
      .map(([value, count]) => ({
        label: labels[value].plural ?? labels[value].label,
        value: count,
        href: `catalog/?${parameter}=${value}`,
        meaning: `${count} of ${entries.length} entries, ${share(count, entries.length)}`,
      }));
  return html`<section class="tile tile--light" aria-labelledby="overview">
<h2 id="overview">What is in the catalog</h2>
<p class="lead">${plural(entries.length, 'entry', 'entries')}. Components, services and programmes are listed separately.</p>
<div class="columns">
<div>
<h3>By type</h3>
${barList(ranked('kind', taxonomy.kinds, 'type'))}
</div>
<div>
<h3>By stage</h3>
${barList(ranked('status', taxonomy.statuses, 'status'))}
</div>
</div>
</section>`;
}

const datasets = ({
  registers: { snapshot, aiUseCases },
}) => html`<section class="tile tile--dark-2" aria-labelledby="datasets">
<h2 id="datasets">${formatNumber(snapshot.records.datasets)} datasets, searchable in English</h2>
<p class="lead">A snapshot of the Estonian data portal with licences, formats and the identifiers that MCP tools ask for.</p>
<p class="actions"><a class="button" href="registers/datasets/">Search datasets</a> <a class="button button--ghost" href="registers/ai-use-cases/">${aiUseCases.length} AI use case records</a></p>
</section>`;

function eestiAi({ entries, reports }) {
  const { projects, planned_total_eur: total, source } = reports.eestiAi;
  const names = new Map(entries.map((entry) => [entry.id, entry.name]));
  const funded = projects.filter((project) => project.planned_2026_eur > 0);
  const rows = funded
    .sort((a, b) => b.planned_2026_eur - a.planned_2026_eur)
    .map((project) => ({
      label: names.get(project.entry),
      value: project.planned_2026_eur,
      href: `catalog/${project.entry}/`,
      meaning: `${formatNumber(project.planned_2026_eur)} euros, ${share(project.planned_2026_eur, total)} of the total`,
    }));
  return html`<section class="tile tile--parchment" aria-labelledby="eesti-ai">
<h2 id="eesti-ai">Eesti.ai plans ${formatNumber(total)} euros for 2026</h2>
<p class="lead">Budget lines of ${funded.length} projects in the <a href="${source}">Government Office report</a>, in euros. These are plans, not verified spending.</p>
<div class="wide">
${barList(rows)}
</div>
<p class="actions"><a class="button" href="guides/eesti-ai-projects/">Results of the Eesti.ai projects</a></p>
</section>`;
}

const contribute = ({ checked }) => html`<section class="tile tile--light" aria-labelledby="contribute">
<h2 id="contribute">Help to keep it current</h2>
<p class="lead">Entries were checked by ${formatDate(checked)}. Corrections from the people behind the services are welcome.</p>
<ul class="cards cards--three">
<li class="card"><h3 class="card__title"><a href="contribute/">Add an entry</a></h3><p class="card__text">Fill in a form and open a pull request or an issue on GitHub. No knowledge of JSON is needed.</p></li>
<li class="card"><h3 class="card__title"><a href="${issueUrl('update-entry')}">Correct an entry</a></h3><p class="card__text">Tell what has changed and link a source. Every entry page also has an edit link.</p></li>
<li class="card"><h3 class="card__title"><a href="${issueUrl('broken-link')}">Report a broken link</a></h3><p class="card__text">Send the address that stopped working, and the new one if you know it.</p></li>
</ul>
</section>`;

export const renderHome = (context) =>
  layout({
    path: '',
    title: TITLE,
    description: DESCRIPTION,
    heading: 'Overview',
    structuredData: {
      '@type': 'DataCatalog',
      name: TITLE,
      description: DESCRIPTION,
      url: SITE_URL,
      dateModified: context.checked,
      inLanguage: 'en',
      license: 'https://opensource.org/license/mit',
      sameAs: REPOSITORY_URL,
      maintainer: { '@type': 'Person', name: 'Alvar Laigna' },
      dataset: {
        '@type': 'Dataset',
        name: `${TITLE}, all entries`,
        description: `${context.entries.length} entries with sources, access terms and status.`,
        license: 'https://opensource.org/license/mit',
        distribution: [
          {
            '@type': 'DataDownload',
            encodingFormat: 'application/json',
            contentUrl: `${SITE_URL}catalog.json`,
          },
          { '@type': 'DataDownload', encodingFormat: 'text/csv', contentUrl: `${SITE_URL}catalog.csv` },
        ],
      },
    },
    content: html`${hero(context)}
${connect(context)}
${topics(context)}
${overview(context)}
${datasets(context)}
${eestiAi(context)}
${contribute(context)}`,
  });
