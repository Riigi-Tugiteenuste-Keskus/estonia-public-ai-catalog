/** Filters and sorts the entries that the page already contains. */
import { bindFilters } from './filters.js';
import { matchesTerms, normalize, toTerms } from './search.js';

const FILTERS = ['type', 'topic', 'status', 'scope'];

const groups = [...document.querySelectorAll('[data-group]')];
const flat = document.querySelector('#flat-list');
const count = document.querySelector('#result-count');
const empty = document.querySelector('#no-results');

const entries = [...document.querySelectorAll('[data-entry]')].map((card) => ({
  card,
  home: card.parentElement,
  name: card.querySelector('.card__title').textContent,
  text: normalize(`${card.textContent} ${card.dataset.words}`),
}));

const ORDER = {
  name: (a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }),
  date: (a, b) => b.card.dataset.date.localeCompare(a.card.dataset.date) || ORDER.name(a, b),
};

/** Moves the cards to one sorted list, or back to their topics in the original order. */
function arrange(order) {
  const compare = ORDER[order];
  const list = flat.querySelector('ul');
  if (compare) list.append(...[...entries].sort(compare).map(({ card }) => card));
  else for (const { card, home } of entries) home.append(card);
  flat.hidden = !compare;
}

let currentOrder = '';

bindFilters(document.querySelector('#filters'), ({ q, order, ...values }) => {
  if (order !== currentOrder) {
    arrange(order);
    currentOrder = order;
  }
  const terms = toTerms(q);
  let visible = 0;
  for (const { card, text } of entries) {
    const matches =
      FILTERS.every((name) => !values[name] || card.dataset[name] === values[name]) &&
      matchesTerms(text, terms);
    card.hidden = !matches;
    if (matches) visible += 1;
  }
  for (const group of groups) group.hidden = !group.querySelector('[data-entry]:not([hidden])');
  count.textContent =
    visible === entries.length ? `${visible} entries` : `${visible} of ${entries.length} entries`;
  empty.hidden = visible > 0;
});
