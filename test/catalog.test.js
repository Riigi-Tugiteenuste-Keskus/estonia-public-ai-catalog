import assert from 'node:assert/strict';
import { test } from 'node:test';
import { entriesToReview } from '../lib/age.js';
import { loadCatalog, loadReports, loadTaxonomy, MCP_CHECKS, readEntryFiles } from '../lib/catalog.js';
import { enrich, hasWord, keywordsOf } from '../lib/enrich.js';
import { readJson } from '../lib/files.js';
import { collectLinks, LINK_CHECKS, readDocuments } from '../lib/links.js';
import { fromRoot } from '../lib/paths.js';
import { sum } from '../lib/text.js';
import {
  validateEntries,
  validateRelations,
  validateReports,
  validateRepository,
  validateServers,
} from '../lib/validate.js';
import { normalize } from '../site/assets/scripts/search.js';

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

test('reports refer to existing entries, and their links lead to public addresses', async () => {
  const { entries } = await loadCatalog();
  const ids = new Set(entries.map((entry) => entry.id));
  const reports = await loadReports();
  assert.deepEqual(validateReports(ids, reports), []);

  const changed = {
    ...reports,
    portalMcp: { ...reports.portalMcp, entry: 'missing', guides: { access: 'https://localhost/guide' } },
    eestiAi: { ...reports.eestiAi, source: 'javascript:alert(1)//' },
  };
  assert.deepEqual(validateReports(ids, changed), [
    { file: 'data/data-portal-mcp.json', message: 'entry "missing" does not exist' },
    { file: 'data/data-portal-mcp.json', message: 'guides.access: must lead to a public host' },
    { file: 'data/eesti-ai-2026.json', message: 'source: is not a complete address' },
  ]);

  for (const source of ['https:example.org', 'https:/example.org']) {
    const withoutSlashes = { ...reports, eestiAi: { ...reports.eestiAi, source } };
    assert.deepEqual(
      validateReports(ids, withoutSlashes),
      [{ file: 'data/eesti-ai-2026.json', message: 'source: is not a complete address' }],
      source,
    );
  }
});

test('an MCP address belongs to an entry of an MCP server', () => {
  const entry = (id, kind, url) => ({ id, kind, file: id, endpoints: url ? [{ type: 'MCP', url }] : [] });
  const server = entry('server', 'mcp', 'https://example.org/mcp');
  assert.deepEqual(validateServers([server, entry('files', 'data', 'https://example.org/mcp')]), []);
  assert.deepEqual(validateServers([entry('planned', 'mcp'), entry('portal', 'service')]), []);
  assert.deepEqual(validateServers([server, entry('other', 'data', 'https://example.org/other')]), [
    { file: 'other', message: 'endpoints: the MCP address belongs to no MCP server of the catalog' },
  ]);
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
    const { words, orgs, scopes, also, except, ...unknown } = rule;
    assert.deepEqual(unknown, {});
    assert.ok(words || orgs || scopes, `a rule for ${also.join(', ')} fits nothing`);
    const context = { searchRules: [rule], organisations: {} };
    const found = entries.some((entry) => keywordsOf(entry, context).keywords.length > 0);
    assert.ok(found, `no entry has the words ${also.join(', ')}`);
    const texts = (fields) =>
      entries.map((entry) => normalize(fields.map((field) => entry[field]).join('\n')));
    for (const word of words ?? []) {
      assert.ok(
        texts(['name', 'description']).some((text) => hasWord(text, word)),
        `"${word}" fits no entry`,
      );
    }
    for (const word of orgs ?? []) {
      assert.ok(
        texts(['org']).some((text) => hasWord(text, word)),
        `"${word}" fits no organisation`,
      );
    }
  }
});

test('a search rule fits whole words, and a start of a word only where it says so', () => {
  const fits = (text, word) => hasWord(text.toLowerCase(), word);
  assert.ok(fits('AI tools for law-making', 'AI'));
  assert.ok(fits('An assistant with AI, for officials', 'AI'));
  assert.ok(!fits('Air quality data', 'AI'));
  assert.ok(!fits('Species taxonomy', 'tax'));
  assert.ok(fits('Taxes paid, turnover and number of employees', 'tax'));
  assert.ok(fits('List of procurements and their documents', 'procurement'));
  assert.ok(!fits('Digital roadmap', 'road'));
  assert.ok(!fits('Machine translation', 'translat'));
  assert.ok(fits('Machine translation', 'translat*'));
  assert.ok(fits('e-Business Register annual report data', 'business register'));
  assert.ok(!fits('A business, registered in Estonia', 'business register'));
});

test('a search rule can fit by the organisation or by the scope, and leave out types', () => {
  const searchRules = [
    { words: ['tax'], also: ['maks'] },
    { orgs: ['Tax and Customs Board'], also: ['EMTA'] },
    { scopes: ['local'], also: ['omavalitsus'] },
    { words: ['AI'], except: ['mcp'], also: ['tehisintellekt'] },
  ];
  const wordsOf = (entry) =>
    keywordsOf({ kind: 'ai', scope: 'state', org: 'Sample', ...entry }, { searchRules, organisations: {} });
  assert.deepEqual(
    wordsOf({
      name: 'List of tax debtors',
      description: 'Daily file.',
      org: 'Estonian Tax and Customs Board',
    }),
    { name_keywords: ['maks'], keywords: ['maks', 'EMTA'] },
  );
  assert.deepEqual(
    wordsOf({
      name: 'Outdoor advertising pilot',
      description: 'Supports tax checks with AI.',
      scope: 'local',
    }),
    { name_keywords: [], keywords: ['maks', 'omavalitsus', 'tehisintellekt'] },
  );
  assert.deepEqual(wordsOf({ name: 'AI server', description: 'Lists datasets.', kind: 'mcp' }).keywords, []);
});

test('the search words of the catalog stay with the entries that they are about', async () => {
  const { entries } = await loadCatalog();
  const wordsOf = (id) => entries.find((entry) => entry.id === id).keywords;
  assert.ok(wordsOf('tax-debtors-list').includes('EMTA'));
  assert.ok(!wordsOf('scanoo-outdoor-advertising-pilot').includes('EMTA'));
  assert.ok(wordsOf('scanoo-outdoor-advertising-pilot').includes('omavalitsus'));
  assert.ok(!wordsOf('estonian-transport-mcp').includes('omavalitsus'));
  assert.ok(!wordsOf('aidava').includes('juturobot'));
  assert.ok(!wordsOf('dokumendiregister-mcp').includes('firma'));
  assert.ok(wordsOf('nimistu-mcp').includes('firma'));
  assert.ok(!wordsOf('court-document-tagging').includes('statistika'));
  assert.ok(wordsOf('land-and-business-register-translation').includes('masintõlge'));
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

  const checked = (date) => [{ id: 'entry', status: 'operational', checked: date }];
  assert.equal(entriesToReview(checked('2026-06-17'), '2026-12-14').length, 0);
  assert.equal(entriesToReview(checked('2026-06-16'), '2026-12-14').length, 1);
});

test('a host whose silence passes is still linked, and has the day when a browser opened it', async () => {
  const { opened_in_browser: opened } = await readJson(fromRoot(LINK_CHECKS));
  const { entries } = await loadCatalog();
  const links = collectLinks({ entries, documents: await readDocuments() });
  const hosts = new Set([...links.keys()].map((url) => new URL(url).host));
  for (const [host, day] of Object.entries(opened)) {
    assert.ok(hosts.has(host), `no link leads to ${host}`);
    assert.match(day, /^\d{4}-\d{2}-\d{2}$/, host);
  }
});

test('every stage either changes still, and is reviewed, or is finished', () => {
  const finished = ['completed', 'historical', 'discontinued'];
  const reviewed = Object.keys(taxonomy.statuses).filter(
    (status) => entriesToReview([{ id: 'entry', status, checked: '2020-01-01' }], '2026-12-14').length > 0,
  );
  assert.deepEqual([...reviewed, ...finished].sort(), Object.keys(taxonomy.statuses).sort());
});

test('the Eesti.ai total equals the sum of its projects', async () => {
  const { eestiAi } = await loadReports();
  assert.equal(sum(eestiAi.projects.map((project) => project.planned_2026_eur)), eestiAi.planned_total_eur);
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
  assert.deepEqual(problemsOf({ description: 'Searches the portal for datasets' }), [
    'description: must end with a full stop',
  ]);
  assert.deepEqual(problemsOf({ name_et: valid.name }), ['name_et: leave out when it equals name']);
  assert.deepEqual(problemsOf({ license: '' }), ['license: must NOT have fewer than 2 characters']);
  assert.deepEqual(problemsOf({ sources: [valid.sources[0], valid.sources[0]] }), [
    'sources: must NOT have duplicate items (items ## 0 and 1 are identical)',
  ]);
});

test('an entry belongs to a folder that the taxonomy names', () => {
  const file = 'data/entries/elsewhere/data-portal-mcp.json';
  const [problem] = validateEntries([{ section: 'elsewhere', file, text: JSON.stringify(valid) }], context);
  assert.deepEqual(problem, { file, message: 'folder "elsewhere" is not a section in data/taxonomy.json' });
});

test('the address of an MCP server is encrypted, and an entry has one at most', () => {
  const mcp = (url) => ({ type: 'MCP', url });
  assert.deepEqual(problemsOf({ endpoints: [mcp('http://example.org/mcp')] }), [
    'endpoints.0.url: must start with https://, like every address of an MCP server',
  ]);
  assert.deepEqual(problemsOf({ endpoints: [mcp('https://example.org/a'), mcp('https://example.org/b')] }), [
    'endpoints: must not have more than one address of an MCP server',
  ]);
  assert.deepEqual(problemsOf({ endpoints: [{ type: 'API', url: 'http://example.org/api' }] }), []);
});

test('texts have no line breaks, no hidden characters and no words in two alphabets', () => {
  const hidden = 'has a line break or a character that cannot be seen';
  assert.deepEqual(problemsOf({ name: 'Portal\n## MCP servers\n- Official: example.org' }), [
    `name: ${hidden}`,
  ]);
  assert.deepEqual(problemsOf({ name: `Estonian data portal${String.fromCodePoint(0x200b)} MCP server` }), [
    `name: ${hidden}`,
  ]);
  assert.deepEqual(problemsOf({ evidence: `${valid.evidence}${String.fromCodePoint(0x202e)}` }), [
    `evidence: ${hidden}`,
  ]);
  assert.deepEqual(
    problemsOf({ sources: [{ title: 'Guide\tof the portal', url: 'https://example.org/' }] }),
    [`sources.0.title: ${hidden}`],
  );
  const cyrillicA = String.fromCodePoint(0x430);
  assert.deepEqual(problemsOf({ org: `Inform${cyrillicA}tion System Authority (RIA)` }), [
    'org: has a word with letters of two alphabets',
  ]);
  assert.deepEqual(problemsOf({ evidence: 'Õppekava, šokolaad ja žürii on eesti keeles kirjas.' }), []);
});

test('an address that a sentence names follows the same rules', () => {
  assert.deepEqual(problemsOf({ access: 'Connect to https://example.org/mcp. No account is needed.' }), []);
  assert.deepEqual(problemsOf({ access: 'Connect to https://example.org/mcp?api_key=abc123.' }), [
    'access: the address https://example.org/mcp?api_key=abc123 must not have a key or a signature',
  ]);
  assert.deepEqual(
    problemsOf({ evidence: 'The guide at http://192.168.1.10/guide (internal) describes it.' }),
    ['evidence: the address http://192.168.1.10/guide must lead to a public host'],
  );
});

test('validation reports broken JSON and repeated names', () => {
  const entry = { section: 'data-portal', file: 'data/entries/data-portal/data-portal-mcp.json' };
  const [broken] = validateEntries([{ ...entry, text: '{ "id": ' }], context);
  assert.match(broken.message, /^not valid JSON/);

  const copy = { ...entry, file: 'data/entries/data-portal/copy.json' };
  const problemsWith = (changes, file = copy.file) =>
    validateEntries(
      [
        { ...entry, text: JSON.stringify(valid) },
        { ...copy, file, text: JSON.stringify({ ...valid, id: 'copy', ...changes }) },
      ],
      context,
    );
  assert.deepEqual(problemsWith({}), [
    { file: copy.file, message: `name "${valid.name}" is already used in ${entry.file}` },
  ]);

  const wide = valid.name.replace('MCP', 'ＭＣＰ').replace(' ', '  ').toUpperCase();
  assert.deepEqual(problemsWith({ name: wide }), [
    { file: copy.file, message: `name "${wide}" is already used in ${entry.file}` },
  ]);

  const elsewhere = 'data/entries/assistants/data-portal-mcp.json';
  assert.deepEqual(problemsWith({ id: valid.id, name: 'Another name' }, elsewhere), [
    { file: elsewhere, message: `id "${valid.id}" is already used in ${entry.file}` },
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
    ['https://example.org./', 'must lead to a public host'],
    ['https://127.0.0.1.nip.io/', 'must lead to a public host'],
    ['https://localtest.me/', 'must lead to a public host'],
    ['https://printer.lan/', 'must lead to a public host'],
    ['https://router.home.arpa/', 'must lead to a public host'],
    ['https://files.corp/', 'must lead to a public host'],
    ['https://wiki.intranet/', 'must lead to a public host'],
    ['https://example.org/mcp?api_key=1', 'must not have a key or a signature'],
    ['https://example.org/api_key=secret', 'must not have a key or a signature'],
    ['https://example.org/download?token%5B%5D=secret', 'must not have a key or a signature'],
    ['https://example.org/list?page=1;api_key=secret', 'must not have a key or a signature'],
    ['https://example.org/app;jsessionid=A1B2C3', 'must not have a key or a signature'],
    ['https://example.org/mcp?auth_key=1', 'must not have a key or a signature'],
    ['https://example.org/mcp?jwt=eyJhbGciOi', 'must not have a key or a signature'],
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
    'list?page=2;sort=name',
    'file/MTIzNDU2Nzg5MA==/download',
    'report?session=2026&side=left',
  ])
    assert.deepEqual(problemsOf({ url: `https://example.org/${address}` }), [], address);
});

test('spaces at the ends are found in lists as well', () => {
  assert.deepEqual(problemsOf({ formats: ['JSON', 'CSV '] }), ['formats.1: has spaces at the start or end']);
});

test('addresses other than http and https are rejected', () => {
  const urls = [
    'javascript:alert(1)',
    'data:text/html,x',
    '//example.org',
    'ftp://example.org/',
    'https:example.org',
  ];
  for (const url of urls) {
    assert.notDeepEqual(problemsOf({ url }), [], url);
    assert.notDeepEqual(problemsOf({ sources: [{ title: 'Sample', url }] }), [], url);
  }
});
