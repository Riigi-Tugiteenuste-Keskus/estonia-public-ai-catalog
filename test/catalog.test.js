import assert from 'node:assert/strict';
import { test } from 'node:test';
import { entriesToReview } from '../lib/age.js';
import { loadCatalog, loadReports, loadTaxonomy, MCP_CHECKS, readEntryFiles } from '../lib/catalog.js';
import { enrich, keywordsOf } from '../lib/enrich.js';
import { readJson } from '../lib/files.js';
import { fromRoot } from '../lib/paths.js';
import {
  validateEntries,
  validateReferences,
  validateRelations,
  validateRepository,
} from '../lib/validate.js';

const schema = await readJson(fromRoot('schema', 'entry.schema.json'));
const taxonomy = await loadTaxonomy();
const files = await readEntryFiles();
const context = { schema, taxonomy, today: '2026-12-31' };

/** A real entry with a fixed date, so that later changes of the entry do not matter here. */
const valid = {
  ...JSON.parse(files.find(({ file }) => file.endsWith('/data-portal-mcp.json')).text),
  checked: '2026-12-14',
};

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
  const facts = schema.properties.mcp.properties;
  assert.deepEqual(Object.keys(facts), Object.keys(taxonomy.mcp));
  for (const [fact, { enum: values }] of Object.entries(facts)) {
    assert.deepEqual(values, Object.keys(taxonomy.mcp[fact].values), fact);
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

test('relations have to lead to other entries', () => {
  const problemsIn = (entries) => validateRelations(entries).map(({ file, message }) => `${file} ${message}`);
  assert.deepEqual(problemsIn([{ id: 'a', file: 'a', data_from: ['b'], part_of: ['b'] }, { id: 'b' }]), []);
  assert.deepEqual(problemsIn([{ id: 'a', file: 'a', data_from: ['a', 'x'] }]), [
    'a data_from: entry "x" does not exist',
    'a data_from: names the entry itself',
  ]);
  assert.deepEqual(
    problemsIn([
      { id: 'a', file: 'a', part_of: ['b'] },
      { id: 'b', file: 'b', part_of: ['c'] },
      { id: 'c', file: 'c', part_of: ['b'] },
    ]),
    ['b part_of: leads back to the entry itself', 'c part_of: leads back to the entry itself'],
  );
});

test('every row of search words belongs to an entry', async () => {
  const [rules, { entries }] = await Promise.all([
    readJson(fromRoot('data', 'search-terms.json')),
    loadCatalog(),
  ]);
  for (const rule of rules) {
    assert.deepEqual(
      Object.keys(rule).filter((key) => !['words', 'also', 'except'].includes(key)),
      [],
    );
    const context = { searchRules: [rule], organisations: {} };
    const found = entries.some((entry) => keywordsOf(entry, context).keywords.length > 0);
    assert.ok(found, `no entry has the words ${rule.words.join(', ')}`);
  }
});

test('a university is not taken for another one with a longer name', async () => {
  const { entries } = await loadCatalog();
  const { keywords } = entries.find(({ org }) => org === 'Tallinn University of Technology');
  assert.ok(keywords.includes('Tallinna Tehnikaülikool'));
  assert.ok(!keywords.includes('Tallinna Ülikool'));
});

test('relations are also there in the opposite direction', async () => {
  const { entries } = await loadCatalog();
  const byId = new Map(entries.map((entry) => [entry.id, entry]));
  assert.ok(byId.get('public-procurement-register-open-data').used_by.includes('margusliinev-rhr-mcp'));
  assert.ok(byId.get('burokratt').parts.includes('burokratt-llm-module'));
  for (const entry of entries) {
    for (const id of entry.data_from) assert.ok(byId.get(id).used_by.includes(entry.id), entry.id);
    for (const id of entry.part_of) assert.ok(byId.get(id).parts.includes(entry.id), entry.id);
  }
});

test('the guide to the data portal names the tools that its MCP server listed', async () => {
  const [{ portalMcp }, recorded] = await Promise.all([loadReports(), readJson(fromRoot(MCP_CHECKS))]);
  const listed = Object.keys(recorded[portalMcp.entry].tools);
  assert.deepEqual(portalMcp.tools.map((tool) => tool.name).sort(), listed);
});

test('the recorded state of a server counts only for its address', () => {
  const server = {
    id: 'sample-mcp',
    kind: 'mcp',
    name: 'Sample',
    org: 'Sample',
    description: 'Sample server.',
    endpoints: [{ type: 'MCP', url: 'https://example.org/mcp' }],
  };
  const checkOf = (checks) =>
    enrich([server], { searchRules: [], organisations: {}, checks })[0].mcp_check ?? null;
  const record = {
    url: 'https://example.org/mcp',
    checked: '2026-12-14',
    result: 'tools',
    tools: { a: '1' },
  };
  assert.deepEqual(checkOf({ 'sample-mcp': record }), {
    checked: '2026-12-14',
    result: 'tools',
    tools: ['a'],
  });
  assert.equal(checkOf({ 'sample-mcp': { ...record, url: 'https://example.org/old' } }), null);
  assert.equal(checkOf({}), null);
});

test('active entries are due for a review after half a year', () => {
  const entries = [
    { id: 'new', status: 'operational', checked: '2026-12-14' },
    { id: 'old', status: 'pilot', checked: '2026-06-01' },
    { id: 'older', status: 'operational', checked: '2026-05-01' },
    { id: 'finished', status: 'completed', checked: '2020-01-01' },
  ];
  assert.deepEqual(
    entriesToReview(entries, '2026-12-14').map(({ id }) => id),
    ['older', 'old'],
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
  assert.deepEqual(problemsOf({ date: '2026-02-31' }), ['date: is not a day in the calendar']);
  assert.deepEqual(problemsOf({ date: '2026-02' }), []);
  assert.deepEqual(problemsOf({ mcp: undefined }), ['mcp: is missing, and every MCP server needs it']);
  assert.deepEqual(problemsOf({ kind: 'data' }), ['mcp: belongs only to MCP servers']);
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

test('addresses lead to public hosts and hold no passwords or keys', () => {
  for (const [url, problem] of [
    ['https://', 'is not a complete address'],
    ['https://user:secret@example.org/', 'must not have a user name or a password'],
    ['http://127.0.0.1:8080/', 'must lead to a public host'],
    ['http://[::1]/', 'must lead to a public host'],
    ['http://printer.local/', 'must lead to a public host'],
    ['http://localhost/', 'must lead to a public host'],
    ['http://.ee/', 'must lead to a public host'],
    ['https://example.org/mcp?api_key=1', 'must not have a key or a signature'],
    ['https://example.org/file?X-Amz-Expires=60&X-Amz-Signature=1', 'must not have a key or a signature'],
    ['https://example.org/#access_token=1', 'must not have a key or a signature'],
    ['https://example.org/file?AWSAccessKeyId=1', 'must not have a key or a signature'],
  ]) {
    assert.deepEqual(problemsOf({ url }), [`url: ${problem}`]);
    assert.deepEqual(problemsOf({ sources: [{ title: 'Sample', url }] }), [`sources.0.url: ${problem}`]);
  }
});

test('links to sections about keys, and harmless parameters, are fine', () => {
  for (const address of [
    'docs#api-key',
    'docs#get-a-token',
    '?sort_key=a',
    '?api_key=',
    'search?keyword=token',
  ])
    assert.deepEqual(problemsOf({ url: `https://example.org/${address}` }), [], address);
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
