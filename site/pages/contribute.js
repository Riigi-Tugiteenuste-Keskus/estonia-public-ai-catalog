import { BRANCH, issueUrl, REPOSITORY_URL } from '../../lib/repository.js';
import { MCP } from '../assets/scripts/entry.js';
import { html, raw } from '../html.js';
import { layout } from '../layout.js';

const attributesOf = (attributes) =>
  Object.entries(attributes).map(([name, value]) =>
    value === true ? raw(` ${name}`) : html` ${raw(name)}="${value}"`,
  );

/** Label text that names required fields, which a star alone would not explain. */
const labelOf = (label, required) =>
  html`${label}${required && html` <span class="field__required">required</span>`}`;

/** Text field. "lines" turns it into a text area. Other properties become attributes of the control. */
const field = ({ name, label, hint, lines, ...attributes }) => {
  const shared = html`class="input" id="${name}" name="${name}"${attributesOf(attributes)}${hint && html` aria-describedby="${name}-hint"`}`;
  return html`<div class="field"><label class="field__label" for="${name}">${labelOf(label, attributes.required)}</label>
${lines ? html`<textarea ${shared} rows="${lines}"></textarea>` : html`<input ${shared}>`}
${hint && html`<p class="field__hint" id="${name}-hint">${hint}</p>`}</div>
`;
};

/** List of options. The form script shows the definition of the chosen one. */
const choice = (
  name,
  label,
  group,
) => html`<div class="field"><label class="field__label" for="${name}">${labelOf(label, true)}</label>
<select id="${name}" name="${name}" aria-describedby="${name}-hint" required><option value="">Choose</option>${Object.entries(
  group,
).map(
  ([value, option]) =>
    html`<option value="${value}" data-definition="${option.description}">${option.label}</option>`,
)}</select>
<p class="field__hint" id="${name}-hint" aria-live="polite"></p></div>
`;

/** Lengths and patterns of a property in the entry schema, as attributes of a control. */
const limitsOf = ({ minLength, maxLength, pattern, format }) => ({
  ...(minLength && { minlength: minLength }),
  ...(maxLength && { maxlength: maxLength }),
  // A pattern attribute has to match the whole text, while the one for addresses only covers the start.
  ...(pattern && { pattern: format === 'uri' ? 'https?://.+' : pattern }),
});

/** Two controls that belong together, such as the title and the address of a source. */
const pair = (fields) => html`<div class="field-row" data-row>${fields.map(
  ({
    name,
    label,
    ...attributes
  }) => html`<label class="field"><span class="field__label">${labelOf(label, attributes.required)}</span>
<input class="input" data-field="${name}"${attributesOf(attributes)}></label>`,
)}</div>
`;

/** Suggestions for the type of a technical address. Other types can be typed in. */
const ADDRESS_TYPES = [MCP, 'REST API', 'API', 'OpenAPI', 'Source code', 'Web app', 'File', 'WMS', 'WFS'];

export function renderContribute({ taxonomy, schema }) {
  const limits = Object.fromEntries(
    Object.entries(schema.properties).map(([name, property]) => [name, limitsOf(property)]),
  );
  const { source, endpoint } = schema.$defs;
  return layout({
    path: 'contribute/',
    title: 'Add an entry',
    description: 'Form that prepares a catalog entry and opens it on GitHub as a pull request or an issue.',
    scripts: ['entry-form.js'],
    content: html`<section class="tile tile--parchment tile--compact">
<h1>Add an entry</h1>
<p class="lead lead--small">The form stays in your browser until you open GitHub, where you sign in and submit. Everything there is public, so leave out passwords, keys, signed links and personal data. To correct an existing entry, use the edit link on its page or <a href="${issueUrl('update-entry')}">open an issue</a>. The <a href="../guides/data-model/">data model</a> explains all fields.</p>
<div class="entry-form">
<form id="entry-form" data-repository="${REPOSITORY_URL}" data-branch="${BRANCH}">
<fieldset>
<legend>Item</legend>
${field({ name: 'name', label: 'Name in English, or the product name', type: 'text', required: true, ...limits.name })}
${field({ name: 'name_et', label: 'Estonian name, if different', type: 'text', lang: 'et', ...limits.name_et })}
${field({ name: 'org', label: 'Responsible organisation or author', type: 'text', required: true, ...limits.org })}
${field({ name: 'description', label: 'What it does', hint: `One factual sentence of up to ${limits.description.maxlength} characters.`, required: true, lines: 3, ...limits.description })}
${field({ name: 'url', label: 'Main page', type: 'url', required: true, hint: 'Repository, project page or blog post.', ...limits.url })}
</fieldset>
<fieldset>
<legend>Classification</legend>
<div class="field-grid">
${choice('section', 'Topic', taxonomy.sections)}
${choice('kind', 'Type', taxonomy.kinds)}
${choice('status', 'Stage', taxonomy.statuses)}
${choice('scope', 'Scope', taxonomy.scopes)}
</div>
${field({ name: 'id', label: 'Identifier', type: 'text', hint: 'Lowercase English words joined by hyphens. Leave it empty to use the name.', ...limits.id })}
</fieldset>
<fieldset id="mcp-facts" disabled hidden>
<legend>MCP server</legend>
<div class="field-grid">
${Object.entries(taxonomy.mcp).map(([name, { label, values }]) => choice(`mcp-${name}`, label, values))}
</div>
</fieldset>
<fieldset>
<legend>Evidence</legend>
${field({ name: 'evidence', label: 'What the sources confirm', hint: 'Facts with dates. Name the stage that the sources support.', required: true, lines: 4, ...limits.evidence })}
${field({ name: 'date', label: 'Date of the evidence', type: 'text', inputmode: 'numeric', hint: 'YYYY, YYYY-MM or YYYY-MM-DD. Leave it empty when the source has no date.', ...limits.date })}
<div class="rows" data-rows="sources">
<p class="rows__title">Sources</p>
${pair([
  {
    name: 'title',
    label: 'Publisher and title',
    type: 'text',
    required: true,
    ...limitsOf(source.properties.title),
  },
  { name: 'url', label: 'Address', type: 'url', required: true, ...limitsOf(source.properties.url) },
])}<button class="button button--pearl" type="button" data-add="sources">Add a source</button>
</div>
</fieldset>
<fieldset>
<legend>Use</legend>
${field({ name: 'access', label: 'Access and limits', hint: 'Who can use it, how, and with what limits. Leave it empty when the sources do not say.', lines: 4, ...limits.access })}
${field({ name: 'license', label: 'Licence', type: 'text', hint: 'As named by the source.' })}
${field({ name: 'formats', label: 'Formats', type: 'text', hint: 'Separated by commas, for example JSON, CSV.' })}
<div class="rows" data-rows="endpoints">
<p class="rows__title">Technical addresses</p>
${pair([
  { name: 'type', label: 'Type', type: 'text', list: 'address-types', ...limitsOf(endpoint.properties.type) },
  { name: 'url', label: 'Address', type: 'url', ...limitsOf(endpoint.properties.url) },
])}<button class="button button--pearl" type="button" data-add="endpoints">Add an address</button>
</div>
<datalist id="address-types">${ADDRESS_TYPES.map((type) => html`<option value="${type}"></option>`)}</datalist>
</fieldset>
<div>
<p class="actions actions--start"><button class="button" type="button" data-action="pull-request">Open a pull request</button> <button class="button button--ghost" type="button" data-action="issue">Send as an issue</button></p>
<p class="field__hint">GitHub opens in a new tab with the answers filled in. Nothing is sent before you confirm it there.</p>
</div>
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
