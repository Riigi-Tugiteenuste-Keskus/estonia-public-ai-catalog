import { BRANCH, issueUrl, REPOSITORY_URL } from '../../lib/repository.js';
import { html, raw } from '../html.js';
import { layout } from '../layout.js';

const attributesOf = (attributes) =>
  Object.entries(attributes).map(([name, value]) =>
    value === true ? raw(` ${name}`) : html` ${raw(name)}="${value}"`,
  );

/** Text field. "lines" turns it into a text area. Other properties become attributes of the control. */
const field = ({ name, label, hint, lines, ...attributes }) => {
  const shared = html`class="input" id="${name}" name="${name}"${attributesOf(attributes)}${hint && html` aria-describedby="${name}-hint"`}`;
  return html`<div class="field"><label class="field__label" for="${name}">${label}</label>
${lines ? html`<textarea ${shared} rows="${lines}"></textarea>` : html`<input ${shared}>`}
${hint && html`<p class="field__hint" id="${name}-hint">${hint}</p>`}</div>
`;
};

/** List of options. The form script shows the definition of the chosen one. */
const choice = (
  name,
  label,
  group,
) => html`<div class="field"><label class="field__label" for="${name}">${label}</label>
<select id="${name}" name="${name}" aria-describedby="${name}-hint" required><option value="">Choose</option>${Object.entries(
  group,
).map(
  ([value, option]) =>
    html`<option value="${value}" data-definition="${option.description}">${option.label}</option>`,
)}</select>
<p class="field__hint" id="${name}-hint" aria-live="polite"></p></div>
`;

const row = (fields) => html`<div class="field-row" data-row>${fields.map(
  ({ key, label, type, required }) => html`<label class="field"><span class="field__label">${label}</span>
<input class="input" data-field="${key}" type="${type}"${required && raw(' required')}></label>`,
)}</div>
`;

export function renderContribute({ taxonomy }) {
  return layout({
    path: 'contribute/',
    title: 'Add an entry',
    description: 'Form that prepares a catalog entry and opens it on GitHub as a pull request or an issue.',
    links: [['guides/data-model/', 'Data model']],
    scripts: ['entry-form.js'],
    content: html`<section class="tile tile--parchment tile--compact">
<h1>Add an entry</h1>
<p class="lead lead--small">The form stays in your browser until you open GitHub, where you sign in and submit. To correct an existing entry, use the edit link on its page or <a href="${issueUrl('update-entry')}">open an issue</a>.</p>
<div class="entry-form">
<form id="entry-form" data-repository="${REPOSITORY_URL}" data-branch="${BRANCH}">
<fieldset>
<legend>Item</legend>
${field({ name: 'name', label: 'Name in English, or the product name', type: 'text', required: true, maxlength: 90 })}
${field({ name: 'name_et', label: 'Estonian name, if different', type: 'text', lang: 'et', maxlength: 120 })}
${field({ name: 'org', label: 'Responsible organisation or author', type: 'text', required: true, maxlength: 200 })}
${field({ name: 'description', label: 'What it does', hint: 'One factual sentence of up to 180 characters.', required: true, minlength: 30, maxlength: 180, lines: 3 })}
${field({ name: 'url', label: 'Main page', type: 'url', required: true, pattern: 'https?://.+', hint: 'Repository, project page or blog post.' })}
</fieldset>
<fieldset>
<legend>Classification</legend>
<div class="field-grid">
${choice('section', 'Topic', taxonomy.sections)}
${choice('kind', 'Type', taxonomy.kinds)}
${choice('status', 'Stage', taxonomy.statuses)}
${choice('scope', 'Scope', taxonomy.scopes)}
</div>
${field({ name: 'id', label: 'Identifier', type: 'text', pattern: '[a-z0-9]+(-[a-z0-9]+)*', maxlength: 60, hint: 'Lowercase English words joined by hyphens. Leave it empty to use the name.' })}
</fieldset>
<fieldset>
<legend>Evidence</legend>
${field({ name: 'evidence', label: 'What the sources confirm', hint: 'Facts with dates. Name the stage that the sources support.', required: true, minlength: 20, lines: 4 })}
${field({ name: 'date', label: 'Date of the evidence', type: 'text', inputmode: 'numeric', pattern: '[12][0-9]{3}(-[01][0-9](-[0-3][0-9])?)?', hint: 'YYYY, YYYY-MM or YYYY-MM-DD. Leave it empty when the source has no date.' })}
<div class="rows" data-rows="sources">
<p class="rows__title">Sources</p>
${row([
  { key: 'title', label: 'Publisher and title', type: 'text', required: true },
  { key: 'url', label: 'Address', type: 'url', required: true },
])}<button class="button button--pearl" type="button" data-add="sources">Add a source</button>
</div>
</fieldset>
<fieldset>
<legend>Use</legend>
${field({ name: 'access', label: 'Access and limits', hint: 'Who can use it, how, and with what limits. Leave it empty when the sources do not say.', lines: 4 })}
${field({ name: 'license', label: 'Licence', type: 'text', hint: 'As named by the source.' })}
${field({ name: 'formats', label: 'Formats', type: 'text', hint: 'Separated by commas, for example JSON, CSV.' })}
<div class="rows" data-rows="endpoints">
<p class="rows__title">Technical addresses</p>
${row([
  { key: 'type', label: 'Type, for example MCP or REST API', type: 'text' },
  { key: 'url', label: 'Address', type: 'url' },
])}<button class="button button--pearl" type="button" data-add="endpoints">Add an address</button>
</div>
</fieldset>
<p class="actions actions--start"><button class="button" type="button" data-action="pull-request">Open a pull request</button> <button class="button button--ghost" type="button" data-action="issue">Send as an issue</button></p>
</form>
<section class="entry-form__preview" aria-labelledby="preview-title">
<h2 id="preview-title">Entry file</h2>
<div class="code" data-copy><pre tabindex="0"><code id="entry-preview"></code></pre></div>
</section>
</div>
<noscript><p class="empty">The form needs JavaScript. You can also <a href="${issueUrl('add-entry')}">open an issue</a>.</p></noscript>
</section>`,
  });
}
