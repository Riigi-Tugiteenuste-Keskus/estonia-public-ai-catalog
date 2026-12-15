import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatProblem } from '../lib/annotations.js';
import { loadCatalog, loadReports } from '../lib/catalog.js';
import { toCatalogJson, toCsv, toLlmsTxt } from '../lib/exports.js';
import { readJson } from '../lib/files.js';
import { fillGeneratedBlocks, renderIndexPage, renderSectionPage, table } from '../lib/markdown.js';
import { fromRoot } from '../lib/paths.js';
import { toCatalogSchema } from '../lib/published-schema.js';
import { formatDate, slugify } from '../lib/text.js';
import { createSchemaValidator } from '../lib/validate.js';
import { openExternalLinksInNewTab } from '../site/external-links.js';
import { html } from '../site/html.js';
import { renderGuide } from '../site/markdown.js';

const catalog = await loadCatalog();
const context = { ...catalog, ...(await loadReports()) };

test('generated blocks are replaced, and the text around them is kept', () => {
  const page = 'Before\n<!-- generated:mcpTools -->\nold\n<!-- /generated:mcpTools -->\nAfter';
  const filled = fillGeneratedBlocks(page, context);
  assert.match(filled, /^Before\n/);
  assert.match(filled, /\nAfter$/);
  assert.match(filled, /`find_datasets_semantic`/);
  assert.doesNotMatch(filled, /\nold\n/);
  assert.equal(fillGeneratedBlocks(filled, context), filled);
});

test('an unknown block is an error', () => {
  assert.throws(
    () => fillGeneratedBlocks('<!-- generated:nothing -->\n<!-- /generated:nothing -->', context),
    /nothing/,
  );
});

test('table cells cannot break the table', () => {
  assert.equal(
    table(['A', 'B:'], [['x | y', 'line\nbreak']]),
    '| A | B |\n| --- | ---: |\n| x \\| y | line break |',
  );
});

test('catalog.json counts its items', () => {
  const json = toCatalogJson(context);
  assert.equal(json.items.length, catalog.entries.length);
  const total = Object.values(json.metadata.counts.kind).reduce((sum, count) => sum + count, 0);
  assert.equal(total, json.metadata.item_count);
  assert.ok(json.items.every((item) => item.section && item.page.endsWith(`/catalog/${item.id}/`)));
});

test('catalog.json follows the schema that it names', async () => {
  const schema = toCatalogSchema(await readJson(fromRoot('schema', 'entry.schema.json')));
  const problemsOf = createSchemaValidator(schema);
  const json = JSON.parse(JSON.stringify(toCatalogJson(context)));
  assert.equal(json.metadata.schema, schema.$id);
  assert.deepEqual(problemsOf(json), []);

  const [{ page, ...withoutPage }, ...others] = json.items;
  assert.deepEqual(problemsOf({ ...json, items: [{ ...withoutPage, colour: 'blue' }, ...others] }), [
    "items.0: must have required property 'page'",
    'unknown field "colour"',
  ]);
});

test('CSV quotes cells and disarms formulas', () => {
  const entry = { ...catalog.entries[0], name: '=SUM(A1), "quoted"', org: '@example' };
  const [, row] = toCsv({ entries: [entry] }).split('\r\n');
  assert.ok(row.startsWith(`${entry.id},"'=SUM(A1), ""quoted""",`));
  assert.ok(row.includes(",'@example,"));
});

test('CSV disarms formulas after a semicolon, where some spreadsheets start a new cell', () => {
  const entry = { ...catalog.entries[0], evidence: 'Open; =1+1;@x;\t-2; a-b; +372' };
  assert.ok(toCsv({ entries: [entry] }).includes("Open; '=1+1;'@x;\t'-2; a-b; '+372"));
});

test('templates escape values and keep nested markup', () => {
  const list = ['<b>', '"q"'].map((text) => html`<li title="${text}">${text}</li>`);
  assert.equal(
    html`<ul>${list}${null}${false}</ul>`.toString(),
    '<ul><li title="&lt;b&gt;">&lt;b&gt;</li><li title="&quot;q&quot;">&quot;q&quot;</li></ul>',
  );
});

test('dates keep the precision of the source', () => {
  assert.equal(formatDate('2026-10-05'), '5 October 2026');
  assert.equal(formatDate('2026-10'), 'October 2026');
  assert.equal(formatDate('2026'), '2026');
  assert.equal(formatDate(null), 'Not dated');
});

test('heading anchors match the ones of GitHub', () => {
  assert.equal(slugify('One query, step by step'), 'one-query-step-by-step');
  assert.equal(slugify('What is in the "Bürokratt" list?'), 'what-is-in-the-bürokratt-list');
});

test('every entry is in the list of its topic and in the index', () => {
  const index = renderIndexPage(context);
  const pages = Object.keys(catalog.taxonomy.sections).map((section) => renderSectionPage(section, context));
  for (const { id, url, description } of catalog.entries) {
    assert.ok(index.includes(`](${url}) - ${description}`), `${id} is missing in the index`);
    assert.equal(pages.filter((page) => page.includes(`/catalog/${id}/)`)).length, 1, id);
  }
});

test('llms.txt names every MCP server with a public address', () => {
  const text = toLlmsTxt(catalog, [{ slug: 'data-model', title: 'Data model' }]);
  const addresses = catalog.entries
    .filter((entry) => entry.kind === 'mcp')
    .flatMap((entry) => entry.endpoints.filter((endpoint) => endpoint.type === 'MCP'));
  assert.ok(addresses.length >= 7);
  for (const { url } of addresses) assert.ok(text.includes(`: ${url} (`), url);
});

test('problems cannot start workflow commands of their own', () => {
  const problem = { file: 'data/entries/a,b.json', message: 'unknown field "x\n::set-env name=A::1"' };
  assert.equal(
    formatProblem(problem, true),
    '::error file=data/entries/a%2Cb.json::unknown field "x%0A::set-env name=A::1"',
  );
  assert.equal(formatProblem({ file: 'a.json', message: 'wrong' }, false), 'a.json: wrong');
});

test('guides show raw HTML as text and link only to web pages', () => {
  const hostile = [
    'Text <img src=x onerror=alert(1)> and [link](javascript:alert(1))',
    '<script>alert(1)</script>',
    '<kbd>Ctrl <meta/http-equiv=refresh content=0;url=//example.org/></kbd>',
    '- <code><img/src=x></code>',
    '| A |\n| --- |\n| <pre><iframe/src=//example.org></pre> |',
    '## <kbd><svg/onload=alert(1)></kbd>',
    '![picture](//example.org/pixel.png) and ![<b>](data:image/svg+xml,x)',
    '[link](https:example.org)',
  ];
  const written = [
    'a',
    'code',
    'h2',
    'li',
    'p',
    'section',
    'table',
    'tbody',
    'td',
    'th',
    'thead',
    'tr',
    'ul',
  ];
  for (const markdown of hostile) {
    const { body } = renderGuide(`# Title\n\n${markdown}\n`, { source: 'docs/test.md', root: '../../' });
    const tags = [...body.matchAll(/<\/?([a-z][^\s>]*)/gi)].map(([, name]) => name);
    const foreign = tags.filter((name) => !written.includes(name));
    assert.deepEqual(foreign, [], markdown);
    assert.doesNotMatch(body, /href="(?!https:)/, markdown);
  }
});

test('only links to other sites open in a new tab', () => {
  const page =
    '<a class="button" href="https://example.org/?a=1&amp;b=2">an example</a><a href="../catalog/">y</a><link rel="canonical" href="https://example.org/">';
  assert.equal(
    openExternalLinksInNewTab(page),
    '<a target="_blank" rel="noopener" class="button" href="https://example.org/?a=1&amp;b=2">an <span class="external">example</span><span class="visually-hidden"> (opens in a new tab)</span></a><a href="../catalog/">y</a><link rel="canonical" href="https://example.org/">',
  );
});
