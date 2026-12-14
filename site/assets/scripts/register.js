/** Searches a register. The index is loaded once and rows are drawn in batches. */
import { bindFilters } from './filters.js';
import { ALTERNATIVE, BATCH, FACETS, IDENTIFIER, LINK, TEXT, TITLE } from './register-rows.js';
import { matchesTerms, normalize, toTerms } from './search.js';
import { copyText } from './site.js';

const list = document.querySelector('#records');
const count = document.querySelector('#result-count');
const more = document.querySelector('#more');
const empty = document.querySelector('#no-results');

const number = new Intl.NumberFormat('en-GB');

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

/** Same markup as recordItem in site/components.js, which draws the first batch. */
function drawRow(row, index) {
  const item = element('li', 'record');
  const title = element('p', 'record__title');
  if (row[LINK]) {
    const link = element('a', '', row[TITLE]);
    link.href = index.baseUrl + row[LINK];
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

  const meta = element('ul', 'record__meta');
  index.facets.forEach((facet, position) => {
    for (const value of row[FACETS + position]) meta.append(element('li', '', facet.values[value]));
  });
  if (index.copyId) {
    const copy = element('button', 'record__copy', 'Copy ID');
    copy.type = 'button';
    copy.append(element('span', 'visually-hidden', ` of ${row[TITLE]}`));
    copy.addEventListener('click', () => copyText(row[IDENTIFIER], copy));
    const cell = element('li');
    cell.append(copy);
    meta.append(cell);
  }
  if (meta.childElementCount > 0) item.append(meta);
  return item;
}

// The page arrives with the first batch, which is not what a filtered address asks for.
if (location.search) list.replaceChildren();

const response = await fetch(list.dataset.index);
if (!response.ok) {
  count.textContent = 'The register could not be loaded. Reload the page to try again.';
  throw new Error(`HTTP ${response.status}`);
}
const index = await response.json();

const texts = index.rows.map((row) =>
  normalize(
    [
      row[TITLE],
      row[ALTERNATIVE],
      row[IDENTIFIER],
      row[TEXT],
      ...index.facets.flatMap((facet, position) =>
        row[FACETS + position].map((value) => facet.values[value]),
      ),
    ].join(' '),
  ),
);

let results = index.rows;
let drawn = 0;

function drawMore() {
  const next = results.slice(drawn, drawn + BATCH);
  list.append(...next.map((row) => drawRow(row, index)));
  drawn += next.length;
  more.hidden = drawn >= results.length;
}

more.addEventListener('click', () => {
  const first = drawn;
  drawMore();
  list.children[first]?.querySelector('a')?.focus();
});

bindFilters(document.querySelector('#filters'), ({ q, ...values }) => {
  const terms = toTerms(q);
  const active = index.facets
    .map((facet, position) => [FACETS + position, values[facet.name]])
    .filter(([, value]) => value)
    .map(([position, value]) => [position, Number(value)]);

  results = index.rows.filter(
    (row, position) =>
      active.every(([facet, value]) => row[facet].includes(value)) && matchesTerms(texts[position], terms),
  );
  list.replaceChildren();
  drawn = 0;
  drawMore();
  const total = number.format(index.rows.length);
  count.textContent =
    results.length === index.rows.length
      ? `${total} ${index.noun}`
      : `${number.format(results.length)} of ${total} ${index.noun}`;
  empty.hidden = results.length > 0;
});
