/** Searches a register. The index is loaded once and rows are drawn in batches. */
import { bindFilters } from './filters.js';
import {
  ALTERNATIVE,
  BATCH,
  FACETS,
  IDENTIFIER,
  LANGUAGE,
  LINK,
  NEW_TAB_HINT,
  splitLastWord,
  TEXT,
  TITLE,
} from './register-rows.js';
import { matchesTerms, normalize, toTerms } from './search.js';
import { copyText } from './site.js';

const list = document.querySelector('#records');
const count = document.querySelector('#result-count');
const more = document.querySelector('#more');
const empty = document.querySelector('#no-results');

const number = new Intl.NumberFormat('en-GB');

/** Index of the register, or null until it has been loaded. */
let index = null;

/** Searchable text of every row, in the order of the rows. */
let texts = [];

let results = [];
let drawn = 0;

/** Latest values of the form. Visitors can type before the index has arrived. */
let filters = {};

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

/** The values of every facet of a row, as texts. */
const facetValues = (row) =>
  index.facets.flatMap((facet, position) => row[FACETS + position].map((value) => facet.values[value]));

/** Adds a button that copies the identifier, in registers that have one. */
function addCopyButton(item, row) {
  if (!index.copyId) return;
  const copy = element('button', 'record__copy', 'Copy ID');
  copy.type = 'button';
  copy.append(element('span', 'visually-hidden', ` of ${row[TITLE]}`));
  copy.addEventListener('click', () => copyText(row[IDENTIFIER], copy));
  const cell = element('li');
  cell.append(copy);
  item.querySelector('.record__meta').append(cell);
}

/** Same markup as recordItem in site/components.js, which draws the first batch. */
function drawRow(row) {
  const item = element('li', 'record');
  const title = element('p', 'record__title');
  if (row[LANGUAGE]) title.lang = row[LANGUAGE];
  if (row[LINK]) {
    const [start, end] = splitLastWord(row[TITLE]);
    const link = element('a', '', start);
    link.href = index.baseUrl + row[LINK];
    link.target = '_blank';
    link.rel = 'noopener';
    link.append(element('span', 'external', end), element('span', 'visually-hidden', NEW_TAB_HINT));
    title.append(link);
  } else {
    title.textContent = row[TITLE];
  }
  item.append(title);

  if (row[ALTERNATIVE]) {
    const alternative = element('p', 'record__alternative', row[ALTERNATIVE]);
    alternative.lang = 'et';
    item.append(alternative);
  }
  if (row[TEXT]) item.append(element('p', 'record__text', row[TEXT]));

  const values = facetValues(row);
  if (values.length > 0 || index.copyId) {
    const meta = element('ul', 'record__meta');
    meta.append(...values.map((value) => element('li', '', value)));
    item.append(meta);
  }
  addCopyButton(item, row);
  return item;
}

function drawMore() {
  const next = results.slice(drawn, drawn + BATCH);
  list.append(...next.map(drawRow));
  drawn += next.length;
  more.hidden = drawn >= results.length;
}

function showCount() {
  const total = number.format(index.rows.length);
  count.textContent =
    results.length === index.rows.length
      ? `${total} ${index.noun}`
      : `${number.format(results.length)} of ${total} ${index.noun}`;
  empty.hidden = results.length > 0;
}

/** Takes over the rows that the page arrived with. Drawing them again would move the focus of a reader. */
function keepFirstBatch() {
  results = index.rows;
  drawn = list.childElementCount;
  more.hidden = drawn >= results.length;
  [...list.children].forEach((item, position) => {
    addCopyButton(item, results[position]);
  });
  showCount();
}

function search({ q, ...values }) {
  const terms = toTerms(q);
  const active = index.facets
    .map((facet, position) => [FACETS + position, values[facet.name], facet.values])
    .filter(([, value]) => value)
    .map(([position, value, options]) => [position, options.indexOf(value)]);

  results = index.rows.filter(
    (row, position) =>
      active.every(([facet, value]) => row[facet].includes(value)) && matchesTerms(texts[position], terms),
  );
  list.replaceChildren();
  drawn = 0;
  drawMore();
  showCount();
}

/** Waits until the page is on the screen, because the index can be large. */
const pagePainted = () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve)));

async function loadIndex() {
  const response = await fetch(list.dataset.index);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

more.addEventListener('click', () => {
  const first = drawn;
  drawMore();
  list.children[first]?.querySelector('a')?.focus();
});

async function start() {
  // The page arrives with the first batch, which is not what a filtered address asks for.
  if (location.search) list.replaceChildren();
  else await pagePainted();

  try {
    index = await loadIndex();
  } catch (error) {
    count.textContent = 'The register could not be loaded. Reload the page to try again.';
    console.error(error);
    return;
  }
  texts = index.rows.map((row) =>
    normalize([row[TITLE], row[ALTERNATIVE], row[IDENTIFIER], row[TEXT], ...facetValues(row)].join(' ')),
  );
  const isFiltered = Object.values(filters).some(Boolean);
  if (isFiltered || list.childElementCount === 0) search(filters);
  else keepFirstBatch();
}

bindFilters(document.querySelector('#filters'), (values) => {
  filters = values;
  if (index) search(filters);
});

start();
