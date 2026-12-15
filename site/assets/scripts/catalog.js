/** Filters and sorts the entries that the page already contains. */
import { bindFilters } from './filters.js';
import { byRelevance, matcherOf, normalize, toTerms } from './search.js';

const FILTERS = ['type', 'topic', 'status', 'scope'];

const form = document.querySelector('#filters');
const mcpFilters = document.querySelector('#mcp-filters');
const defaultOrder = form.elements.order.options[0];
const groups = [...document.querySelectorAll('[data-group]')];
const flat = document.querySelector('#flat-list');
const count = document.querySelector('#result-count');
const empty = document.querySelector('#no-results');

const entries = [...document.querySelectorAll('[data-entry]')].map((card) => {
  const { entry: id, names, search, scope, connections, traits = '' } = card.dataset;
  const name = card.querySelector('.card__title').textContent;
  return {
    card,
    home: card.parentElement,
    name,
    text: normalize(search),
    traits: traits.split(' '),
    match: {
      id,
      name: normalize(name),
      names: normalize(`${name} ${names}`),
      org: normalize(card.querySelector('.card__org').textContent),
      isOfficial: scope !== 'community',
      connections: Number(connections),
    },
  };
});

const ORDER = {
  name: (a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }),
  date: (a, b) => b.card.dataset.date.localeCompare(a.card.dataset.date) || ORDER.name(a, b),
};

function bestMatchFirst(terms) {
  const compare = byRelevance(terms);
  return (a, b) => compare(a.match, b.match);
}

/** Moves the cards to one sorted list, or back to their topics in the original order. */
function arrange(compare) {
  const list = flat.querySelector('ul');
  if (compare) list.append(...[...entries].sort(compare).map(({ card }) => card));
  else for (const { card, home } of entries) home.append(card);
  flat.hidden = !compare;
}

/** The questions about MCP servers are shown, and count, only when that type is chosen. */
function showMcpFilters() {
  mcpFilters.disabled = form.elements.type.value !== 'mcp';
  mcpFilters.hidden = mcpFilters.disabled;
  if (mcpFilters.disabled) for (const box of mcpFilters.elements) box.checked = false;
}

let arrangement = 'q=';

function show({ q, order, ...values }) {
  const terms = toTerms(q);
  const isSearch = terms.length > 0;
  defaultOrder.textContent = isSearch ? 'Best match first' : 'By topic';
  const wanted = order ? `order=${order}` : `q=${terms.join(' ')}`;
  if (wanted !== arrangement) {
    arrange(ORDER[order] ?? (isSearch && bestMatchFirst(terms)));
    arrangement = wanted;
  }

  const traits = [...mcpFilters.elements].filter((box) => box.checked);
  const filtered = entries.filter(
    ({ card, traits: own }) =>
      FILTERS.every((name) => !values[name] || card.dataset[name] === values[name]) &&
      traits.every(({ name }) => own.includes(name)),
  );
  // The search looks only at the entries that the filters leave, also when it chooses how to match.
  const fits = matcherOf(
    filtered.map(({ text }) => text),
    terms,
  );
  const found = new Set(filtered.filter(({ text }) => fits(text)));
  for (const entry of entries) entry.card.hidden = !found.has(entry);
  for (const group of groups) group.hidden = !group.querySelector('[data-entry]:not([hidden])');
  count.textContent =
    found.size === entries.length ? `${found.size} entries` : `${found.size} of ${entries.length} entries`;
  empty.hidden = found.size > 0;
}

bindFilters(form, show, showMcpFilters);
