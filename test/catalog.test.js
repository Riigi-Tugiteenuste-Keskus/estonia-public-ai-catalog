import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadCatalog, loadReports, loadTaxonomy, readEntryFiles } from '../lib/catalog.js';
import { readJson } from '../lib/files.js';
import { fromRoot } from '../lib/paths.js';
import { validateEntries, validateReferences, validateRepository } from '../lib/validate.js';

const schema = await readJson(fromRoot('schema', 'entry.schema.json'));
const taxonomy = await loadTaxonomy();
const files = await readEntryFiles();
const context = { schema, taxonomy, today: '2026-12-31' };

/** A real entry with a fixed date, so that later changes of the entry do not matter here. */
const valid = {
  ...JSON.parse(files.find(({ file }) => file.endsWith('/data-portal-mcp.json')).text),
  checked: '2026-12-14',
};

/** Validates one entry with some fields changed. */
const problemsOf = (changes, file = 'data/entries/data-portal/data-portal-mcp.json') =>
  validateEntries(
    [{ section: 'data-portal', file, text: JSON.stringify({ ...valid, ...changes }) }],
    context,
  ).map(({ message }) => message);

test('every entry in the catalog is valid', async () => {
  assert.deepEqual(await validateRepository(), { count: files.length, problems: [] });
});

test('the schema and the taxonomy name the same values', () => {
  for (const [field, group] of [
    ['kind', 'kinds'],
    ['scope', 'scopes'],
    ['status', 'statuses'],
  ]) {
    assert.deepEqual([...schema.properties[field].enum].sort(), Object.keys(taxonomy[group]).sort());
  }
});

test('every topic has entries', async () => {
  const { entries } = await loadCatalog();
  const used = new Set(entries.map((entry) => entry.section));
  assert.deepEqual(
    Object.keys(taxonomy.sections).filter((section) => !used.has(section)),
    [],
  );
});

test('reports refer to existing entries', async () => {
  const { entries } = await loadCatalog();
  assert.deepEqual(validateReferences(new Set(entries.map((entry) => entry.id)), await loadReports()), []);
});

test('the community servers of a source are community MCP entries', async () => {
  const [{ entries }, { comparison }] = await Promise.all([loadCatalog(), loadReports()]);
  const servers = new Set(
    entries.filter(({ kind, scope }) => kind === 'mcp' && scope === 'community').map(({ id }) => id),
  );
  const listed = comparison.sources.flatMap((source) => source.community_mcp);
  assert.ok(listed.length > 0);
  assert.deepEqual(
    listed.filter((id) => !servers.has(id)),
    [],
  );
});

test('the Eesti.ai total equals the sum of its projects', async () => {
  const { eestiAi } = await loadReports();
  const total = eestiAi.projects.reduce((sum, project) => sum + project.planned_2026_eur, 0);
  assert.equal(total, eestiAi.planned_total_eur);
});

test('validation explains what is wrong', () => {
  assert.deepEqual(problemsOf({}), []);
  assert.deepEqual(problemsOf({ colour: 'blue' }), ['unknown field "colour"']);
  assert.match(problemsOf({ status: 'live' })[0], /^status: must be one of operational, /);
  assert.deepEqual(problemsOf({ sources: [] }), ['sources: must NOT have fewer than 1 items']);
  assert.deepEqual(problemsOf({ description: 'Searches the portal for datasets. It also reads them.' }), [
    'description: must be one sentence',
  ]);
  assert.deepEqual(problemsOf({ checked: '2027-01-01' }), ['checked: is in the future']);
  assert.deepEqual(problemsOf({ endpoints: [{ type: 'mcp server', url: 'https://example.org/mcp' }] }), [
    'endpoints.0.type: write "MCP" for the address of an MCP server',
  ]);
  assert.deepEqual(problemsOf({ id: 'other-name' }), ['id "other-name" must equal the file name']);
});

test('validation reports broken JSON and repeated names', () => {
  const entry = { section: 'data-portal', file: 'data/entries/data-portal/data-portal-mcp.json' };
  const [broken] = validateEntries([{ ...entry, text: '{ "id": ' }], context);
  assert.match(broken.message, /^not valid JSON/);

  const copy = { ...entry, file: 'data/entries/data-portal/copy.json' };
  const problems = validateEntries(
    [
      { ...entry, text: JSON.stringify(valid) },
      { ...copy, text: JSON.stringify({ ...valid, id: 'copy' }) },
    ],
    context,
  );
  assert.deepEqual(problems, [
    { file: copy.file, message: `name "${valid.name}" is already used in ${entry.file}` },
  ]);
});

test('addresses lead to public hosts and hold no passwords', () => {
  for (const [url, problem] of [
    ['https://', 'is not a complete address'],
    ['https://user:secret@example.org/', 'must not have a user name or a password'],
    ['http://127.0.0.1:8080/', 'must lead to a public host'],
    ['http://[::1]/', 'must lead to a public host'],
    ['http://printer.local/', 'must lead to a public host'],
    ['http://localhost/', 'must lead to a public host'],
    ['http://.ee/', 'must lead to a public host'],
  ]) {
    assert.deepEqual(problemsOf({ url }), [`url: ${problem}`]);
    assert.deepEqual(problemsOf({ sources: [{ title: 'Sample', url }] }), [`sources.0.url: ${problem}`]);
  }
});

test('spaces at the ends are found in lists as well', () => {
  assert.deepEqual(problemsOf({ formats: ['JSON', 'CSV '] }), ['formats.1: has spaces at the start or end']);
});

test('addresses other than http and https are rejected', () => {
  for (const url of ['javascript:alert(1)', 'data:text/html,x', '//example.org', 'ftp://example.org/']) {
    assert.notDeepEqual(problemsOf({ url }), [], url);
    assert.notDeepEqual(problemsOf({ sources: [{ title: 'Sample', url }] }), [], url);
  }
});
