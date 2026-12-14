/** Contribution form: builds the entry file and hands it over to GitHub. */
import { toEntry, toFile, toId } from './entry.js';
import { copyText } from './site.js';

const form = document.querySelector('#entry-form');
const preview = document.querySelector('#entry-preview');
const { repository, branch } = form.dataset;

const today = () => new Date().toISOString().slice(0, 10);

/** Adds an empty copy of the last row of a repeated group. */
function addRow(group) {
  const rows = group.querySelectorAll('[data-row]');
  const row = rows[rows.length - 1].cloneNode(true);
  for (const input of row.querySelectorAll('input')) {
    input.value = '';
    input.required = false;
  }
  rows[rows.length - 1].after(row);
  row.querySelector('input').focus();
}

const readRows = (name) =>
  [...form.querySelectorAll(`[data-rows="${name}"] [data-row]`)].map((row) =>
    Object.fromEntries([...row.querySelectorAll('input')].map((input) => [input.dataset.field, input.value])),
  );

const readEntry = () =>
  toEntry(
    {
      ...Object.fromEntries(new FormData(form)),
      endpoints: readRows('endpoints'),
      sources: readRows('sources'),
    },
    today(),
  );

function checkDescription() {
  const field = form.elements.description;
  field.setCustomValidity(/[.!?]\s+\p{Lu}/u.test(field.value) ? 'Use one sentence.' : '');
}

function showDefinitions() {
  for (const list of form.querySelectorAll('select')) {
    form.querySelector(`#${list.id}-hint`).textContent = list.selectedOptions[0].dataset.definition ?? '';
  }
}

function refresh() {
  checkDescription();
  showDefinitions();
  form.elements.id.placeholder = toId(form.elements.name.value) || 'made from the name';
  preview.textContent = toFile(readEntry());
}

/** GitHub opens its editor with the file filled in, and turns it into a pull request. */
function pullRequestUrl(entry) {
  const url = new URL(`${repository}/new/${branch}/data/entries/${form.elements.section.value}`);
  url.searchParams.set('filename', `${entry.id}.json`);
  url.searchParams.set('value', toFile(entry));
  return url;
}

function issueUrl(entry) {
  const url = new URL(`${repository}/issues/new`);
  const fields = {
    template: 'add-entry.yml',
    title: `Add: ${entry.name}`,
    name: entry.name,
    org: entry.org,
    url: entry.url,
    description: entry.description,
    sources: entry.sources.map((source) => `${source.title}: ${source.url}`).join('\n'),
    details: toFile(entry),
  };
  for (const [field, value] of Object.entries(fields)) url.searchParams.set(field, value);
  return url;
}

const ACTIONS = {
  'pull-request': (entry) => open(pullRequestUrl(entry), '_blank', 'noopener'),
  issue: (entry) => open(issueUrl(entry), '_blank', 'noopener'),
  copy: (entry, button) => copyText(toFile(entry), button),
};

form.addEventListener('input', refresh);
form.addEventListener('submit', (event) => event.preventDefault());
form.addEventListener('click', (event) => {
  const button = event.target.closest('button');
  if (!button) return;
  if (button.dataset.add) addRow(form.querySelector(`[data-rows="${button.dataset.add}"]`));
  const action = ACTIONS[button.dataset.action];
  if (action && form.reportValidity()) action(readEntry(), button);
});

refresh();
