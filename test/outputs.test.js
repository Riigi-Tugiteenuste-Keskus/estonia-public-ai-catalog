import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadCatalog, loadReports } from '../lib/catalog.js';
import { toCatalogJson, toCsv } from '../lib/exports.js';
import { fillGeneratedBlocks, table } from '../lib/markdown.js';
import { formatDate, slugify } from '../lib/text.js';
import { html } from '../site/html.js';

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

test('CSV quotes cells and disarms formulas', () => {
  const entry = { ...catalog.entries[0], name: '=SUM(A1), "quoted"', org: '@example' };
  const [, row] = toCsv({ entries: [entry] }).split('\r\n');
  assert.ok(row.startsWith(`${entry.id},"'=SUM(A1), ""quoted""",`));
  assert.ok(row.includes(",'@example,"));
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
