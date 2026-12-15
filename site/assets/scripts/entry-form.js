/** Contribution form: builds the entry file and hands it over to GitHub. */
import {
  isOneSentence,
  isRealDate,
  problemOfAddress,
  todayInEstonia,
  toEntry,
  toFile,
  toId,
} from './entry.js';

const form = document.querySelector('#entry-form');
const preview = document.querySelector('#entry-preview');
const mcpFacts = document.querySelector('#mcp-facts');
const { repository, branch } = form.dataset;

function addRow(group) {
  const rows = group.querySelectorAll('[data-row]');
  const row = rows[rows.length - 1].cloneNode(true);
  for (const input of row.querySelectorAll('input')) {
    input.value = '';
    input.required = false;
  }
  for (const mark of row.querySelectorAll('.field__required')) mark.remove();
  rows[rows.length - 1].after(row);
  row.querySelector('input').focus();
}

const readRows = (name) =>
  [...form.querySelectorAll(`[data-rows="${name}"] [data-row]`)].map((row) =>
    Object.fromEntries([...row.querySelectorAll('input')].map((input) => [input.dataset.field, input.value])),
  );

/** Answers about an MCP server, such as "deployment" from the list "mcp-deployment". */
const readMcpFacts = () =>
  Object.fromEntries(
    [...mcpFacts.querySelectorAll('select')].map(({ name, value }) => [name.replace('mcp-', ''), value]),
  );

const readEntry = () =>
  toEntry(
    {
      ...Object.fromEntries(new FormData(form)),
      endpoints: readRows('endpoints'),
      sources: readRows('sources'),
      mcp: readMcpFacts(),
    },
    todayInEstonia(),
  );

/** What is wrong with a text as it goes into the file, where spaces at the ends do not count. */
function problemOf(control, text) {
  if (!text) return control.required ? 'Fill in this field.' : '';
  if (text.length < control.minLength) return `Use at least ${control.minLength} characters.`;
  if (control.maxLength > 0 && text.length > control.maxLength) {
    return `Use up to ${control.maxLength} characters, counting the full stop.`;
  }
  if (control.name === 'date' && !isRealDate(text)) return 'Use a date that exists.';
  const problem = control.type === 'url' && problemOfAddress(text);
  return problem ? `This address ${problem}.` : '';
}

/** Adds messages for answers that the browser would accept, but the catalog does not. */
function checkAnswers(entry) {
  for (const control of form.querySelectorAll('input[name], textarea[name]')) {
    const value = entry[control.name];
    control.setCustomValidity(problemOf(control, typeof value === 'string' ? value : control.value.trim()));
  }
  const { description, id, name } = form.elements;
  if (name.value.trim() && !entry.id) id.setCustomValidity('Write an identifier, as the name gives none.');
  if (description.value && !isOneSentence(description.value))
    description.setCustomValidity('Use one sentence.');

  for (const row of form.querySelectorAll('[data-row]')) {
    const inputs = [...row.querySelectorAll('input')];
    const isPartial =
      inputs.some((input) => input.value.trim()) && inputs.some((input) => !input.value.trim());
    for (const input of inputs) {
      const text = input.value.trim();
      const isMissing = isPartial && !text;
      input.setCustomValidity(
        isMissing ? 'Fill in both fields, or leave both empty.' : problemOf(input, text),
      );
    }
  }
}

function showDefinitions() {
  for (const list of form.querySelectorAll('select')) {
    form.querySelector(`#${list.id}-hint`).textContent = list.selectedOptions[0].dataset.definition ?? '';
  }
}

function refresh() {
  mcpFacts.disabled = form.elements.kind.value !== 'mcp';
  mcpFacts.hidden = mcpFacts.disabled;
  const entry = readEntry();
  checkAnswers(entry);
  showDefinitions();
  form.elements.id.placeholder = toId(form.elements.name.value) || 'made from the name';
  preview.textContent = toFile(entry);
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
};

form.addEventListener('input', refresh);
form.addEventListener('submit', (event) => event.preventDefault());
form.addEventListener('click', (event) => {
  const button = event.target.closest('button');
  if (!button) return;
  if (button.dataset.add) addRow(form.querySelector(`[data-rows="${button.dataset.add}"]`));
  const action = ACTIONS[button.dataset.action];
  if (action && form.reportValidity()) action(readEntry());
});

refresh();
