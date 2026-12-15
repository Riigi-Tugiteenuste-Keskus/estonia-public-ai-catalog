import assert from 'node:assert/strict';
import { mock, test } from 'node:test';
import { loadCatalog, loadRegisters, loadTaxonomy } from '../lib/catalog.js';
import { readJson } from '../lib/files.js';
import { fromRoot } from '../lib/paths.js';
import { validateEntries } from '../lib/validate.js';
import {
  isOneSentence,
  problemOfAnswer,
  problemsOfRows,
  todayInEstonia,
  toEntry,
  toFile,
  toId,
} from '../site/assets/scripts/entry.js';
import { fill, toQuery } from '../site/assets/scripts/filters.js';
import { splitLastWord, toRecord } from '../site/assets/scripts/register-rows.js';
import {
  byRelevance,
  matcherOf,
  matchesRecord,
  matchesTerms,
  normalize,
  toTerms,
} from '../site/assets/scripts/search.js';
import { findEntries } from '../site/components.js';
import { buildIndex, REGISTERS } from '../site/register-index.js';

test('search ignores case and diacritics, and needs every word', () => {
  const text = normalize('Bürokratt on id.ee, Riigi Infosüsteemi Amet');
  assert.ok(matchesTerms(text, toTerms('burokratt')));
  assert.ok(matchesTerms(text, toTerms('  AMET   Bürokratt ')));
  assert.ok(!matchesTerms(text, toTerms('bürokratt tallinn')));
  assert.ok(matchesTerms(text, toTerms('')));
});

test('a short word has to begin a word of the text', () => {
  const finds = (text, query) => matchesTerms(normalize(text), toTerms(query));
  assert.ok(finds('Information System Authority (RIA)', 'RIA'));
  assert.ok(!finds('Teaching material', 'RIA'));
  assert.ok(finds('Business register', 'gister'));
});

test('a term that begins with a full stop is found inside a word', () => {
  const finds = (text, query) => matchesTerms(normalize(text), toTerms(query));
  assert.ok(finds('Bürokratt on id.ee', '.ee'));
  assert.ok(!finds('Bürokratt on id.ee', '.eu'));
});

test('parts of words count only when no entry has a word that begins with the term', () => {
  const texts = ['ehis education register', 'tehisintellekt', 'business register'].map(normalize);
  const found = (query) => texts.filter(matcherOf(texts, toTerms(query)));
  assert.deepEqual(found('EHIS'), ['ehis education register']);
  assert.deepEqual(found('intellekt'), ['tehisintellekt']);
  assert.deepEqual(found('register'), ['ehis education register', 'business register']);
  assert.deepEqual(found('missing'), []);
  assert.equal(found('').length, texts.length);
});

test('people find entries in Estonian, by institution and by site', async () => {
  const { entries, taxonomy } = await loadCatalog();
  const find = (query) => findEntries(entries, taxonomy, query).map(({ id }) => id);
  for (const [query, ...expected] of [
    [
      'riigihange',
      'public-procurement-register-open-data',
      'margusliinev-rhr-mcp',
      'ted-mcp',
      'riigihanked-eu',
    ],
    [
      'äriregister',
      'business-register-open-data',
      'business-register-rest-api',
      'nimistu-mcp',
      'arikratt-mcp',
    ],
    [
      'business register',
      'business-register-open-data',
      'nimistu-mcp',
      'estonia-ai-kit-business-register-mcp',
    ],
    ['uhistransport', 'public-transport-register-gtfs', 'estonian-transport-mcp'],
    ['ettevõtlus', 'ai-voucher', 'business-development-grant', 'business-register-open-data'],
    ['õigusaktid', 'riigi-teataja-xml-open-data', 'lahend-mcp', 'minutark-mcp'],
    ['Statistikaamet', 'statistics-estonia-api'],
    ['juturobot', 'burokratt', 'procurement-mind'],
    ['elektrihind', 'elering-live-api', 'eesti-data-mcp'],
    ['maksuvõlglased', 'tax-debtors-list'],
    ['Maa- ja Ruumiamet', 'land-board-wms', 'in-ads-address-search'],
    ['andmed.eesti.ee', 'data-portal-mcp', 'estonian-data-portal'],
  ]) {
    const found = find(query);
    assert.deepEqual(
      expected.filter((id) => !found.includes(id)),
      [],
      query,
    );
    assert.ok(found.length < entries.length / 4, `"${query}" finds ${found.length} entries`);
  }
});

test('entries are found by what their card shows: the year, the month, the stage and the type', async () => {
  const { entries, taxonomy } = await loadCatalog();
  const missing = (query, expected) => {
    const found = new Set(findEntries(entries, taxonomy, query));
    return expected.filter((entry) => !found.has(entry)).map(({ id }) => id);
  };
  const dated = (start) => entries.filter(({ date }) => date?.startsWith(start));
  assert.ok(dated('2025').length > 10 && dated('2026-12').length > 10);
  assert.deepEqual(missing('2025', dated('2025')), []);
  assert.deepEqual(missing('december 2026', dated('2026-12')), []);
  assert.deepEqual(
    missing(
      'pilot',
      entries.filter(({ status }) => status === 'pilot'),
    ),
    [],
  );
  assert.deepEqual(
    missing(
      'MCP server',
      entries.filter(({ kind }) => kind === 'mcp'),
    ),
    [],
  );
});

test('a search within filtered entries chooses its way of matching among them', async () => {
  const { entries, taxonomy } = await loadCatalog();
  const found = (some, query) => findEntries(some, taxonomy, query).map(({ id }) => id);
  const servers = entries.filter(({ kind }) => kind === 'mcp');
  assert.ok(found(servers, 'kratt').includes('arikratt-mcp'));
  assert.ok(!found(entries, 'kratt').includes('arikratt-mcp'));
  assert.ok(found(entries, 'kratt').includes('kodaniku-kratt'));
});

test('a register finds a short term in words, and an identifier only by a long start', async () => {
  const record = { text: normalize('3D buildings of Tallinn'), id: '96b0f066-3d29-4c1e-9a55-0123456789ab' };
  assert.ok(matchesRecord(record, toTerms('3D tallinn')));
  assert.ok(matchesRecord(record, toTerms('96B0F066')));
  assert.ok(matchesRecord(record, toTerms('96b0f066-3d29-4c1e-9a55-0123456789ab buildings')));
  assert.ok(!matchesRecord(record, toTerms('3d29')));
  assert.ok(!matchesRecord(record, toTerms('96b0')));

  const { datasets } = await loadRegisters();
  const { rows, facets } = buildIndex(REGISTERS.datasets, datasets);
  const found = rows.map((row) => toRecord(row, facets)).filter((row) => matchesRecord(row, toTerms('3D')));
  assert.ok(found.length > 0 && found.length < 30, `"3D" finds ${found.length} datasets`);
  assert.ok(found.every(({ text }) => /(^|[^a-z0-9])3d/.test(text)));
});

test('a long text of a register is cut at a word, or at the limit when it has no spaces', () => {
  const { describe } = REGISTERS.usageStories;
  const cut = (description) => describe({ title: 'Story', description }).text;
  assert.equal(cut('Short text.'), 'Short text.');
  assert.equal(cut(`${'word '.repeat(60)}end`), `${'word '.repeat(52).trim()} ...`);
  assert.equal(cut('x'.repeat(300)), `${'x'.repeat(260)} ...`);
});

test('a filter form shows the parameters of an address', () => {
  const shown = (control, query) => {
    fill(control, new URLSearchParams(query));
    return control;
  };
  assert.equal(shown({ type: 'radio', name: 'type', value: 'mcp' }, 'type=mcp').checked, true);
  assert.equal(shown({ type: 'radio', name: 'type', value: 'mcp', checked: true }, '').checked, false);
  assert.equal(shown({ type: 'radio', name: 'type', value: '' }, '').checked, true);
  assert.equal(shown({ type: 'radio', name: 'type', value: '', checked: true }, 'type=mcp').checked, false);
  assert.equal(shown({ type: 'checkbox', name: 'read-only', value: '1' }, 'read-only=1').checked, true);
  assert.equal(
    shown({ type: 'checkbox', name: 'read-only', value: '1', checked: true }, 'q=x').checked,
    false,
  );
  assert.equal(shown({ type: 'checkbox', name: 'read-only', value: '1' }, 'read-only=0').checked, false);
  assert.equal(shown({ type: 'checkbox', name: 'read-only', value: '1' }, 'read-only=').checked, false);
  assert.equal(shown({ type: 'search', name: 'q', value: 'old' }, 'q=riigi+hange').value, 'riigi hange');
  assert.equal(shown({ type: 'select-one', name: 'topic', value: 'old' }, '').value, '');
});

test('the address names only the filters that are set', () => {
  assert.equal(
    toQuery({ q: 'riigi hange', type: 'mcp', topic: '', 'read-only': '1' }),
    'q=riigi+hange&type=mcp&read-only=1',
  );
  assert.equal(toQuery({ q: '', type: '' }), '');
});

test('the best match comes first, and public bodies before others that match as well', () => {
  const entry = (id, name, { names = name, org = '', isOfficial = false, connections = 0 } = {}) => ({
    id,
    name: normalize(name),
    names: normalize(names),
    org: normalize(org),
    isOfficial,
    connections,
  });
  const sample = [
    entry('mentions-it', 'Company search'),
    entry('from-the-board', 'Statistics', { org: 'Register Board' }),
    entry('community', 'Register adapter'),
    entry('popular', 'Register search', { connections: 2 }),
    entry('official', 'Company data', { names: 'Company data register', isOfficial: true }),
    entry('longer-word', 'Registers of ships', { isOfficial: true, connections: 9 }),
    entry('register', 'The register'),
  ];
  const order = (query) => [...sample].sort(byRelevance(toTerms(query))).map(({ id }) => id);
  assert.deepEqual(order('register'), [
    'register',
    'official',
    'popular',
    'community',
    'longer-word',
    'from-the-board',
    'mentions-it',
  ]);
});

test('identifiers come from names', () => {
  assert.equal(toId('Bürokratt on id.ee'), 'burokratt-on-id-ee');
  assert.equal(toId('Šokolaadi ž-test (2026)'), 'sokolaadi-z-test-2026');
  assert.ok(toId('word '.repeat(40)).length <= 60);
  assert.doesNotMatch(toId('word '.repeat(40)), /-$/);
});

const ANSWERS = {
  name: ' Sample  API ',
  name_et: 'Sample API',
  org: 'Example Board',
  kind: 'data',
  scope: 'state',
  status: 'documented',
  date: '',
  url: 'https://example.org/',
  description: 'Returns sample records for tests as JSON',
  evidence: 'The guide of 1 December 2026 describes the API',
  access: '',
  license: '',
  formats: 'JSON, CSV, JSON, ',
  endpoints: [{ type: '', url: '' }],
  sources: [
    { title: 'Example Board: guide', url: 'https://example.org/guide' },
    { title: '', url: '' },
  ],
};

const schema = await readJson(fromRoot('schema', 'entry.schema.json'));
const taxonomy = await loadTaxonomy();

const problemsOf = (entry) =>
  validateEntries(
    [{ section: 'data-portal', file: `data/entries/data-portal/${entry.id}.json`, text: toFile(entry) }],
    { schema, taxonomy, today: '2026-12-14' },
  );

test('an answered form becomes a valid entry', () => {
  const entry = toEntry(ANSWERS, '2026-12-14');
  assert.deepEqual([entry.id, entry.name, entry.name_et], ['sample-api', 'Sample API', undefined]);
  assert.deepEqual([entry.date, entry.access, entry.license], [null, null, null]);
  assert.deepEqual([entry.formats, entry.endpoints], [['JSON', 'CSV'], []]);
  assert.deepEqual(problemsOf(entry), []);
});

test('only an MCP server gets the facts of one', () => {
  const mcp = {
    deployment: 'remote',
    authentication: 'none',
    operations: 'read',
    source_code: 'open',
    price: 'free',
  };
  assert.equal('mcp' in toEntry({ ...ANSWERS, mcp }, '2026-12-14'), false);
  const server = toEntry({ ...ANSWERS, kind: 'mcp', mcp }, '2026-12-14');
  assert.deepEqual([server.mcp, problemsOf(server)], [mcp, []]);
});

test('texts end with one full stop, and MCP addresses get the expected type', () => {
  const entry = toEntry(
    {
      ...ANSWERS,
      description: 'Returns sample records for tests as JSON!!',
      access: 'Open to everyone. ',
      endpoints: [{ type: 'mcp server', url: 'https://example.org/mcp' }],
    },
    '2026-12-14',
  );
  assert.equal(entry.description, 'Returns sample records for tests as JSON.');
  assert.equal(entry.access, 'Open to everyone.');
  assert.deepEqual(entry.endpoints, [{ type: 'MCP', url: 'https://example.org/mcp' }]);
  assert.deepEqual(problemsOf(entry), []);
});

test('addresses are encoded as the schema expects', () => {
  const url = 'https://example.org/õppekava "2026"?q=jäätmed';
  const entry = toEntry({ ...ANSWERS, url, sources: [{ title: 'Example Board: list', url }] }, '2026-12-14');
  assert.equal(entry.url, 'https://example.org/%C3%B5ppekava%20%222026%22?q=j%C3%A4%C3%A4tmed');
  assert.equal(entry.sources[0].url, entry.url);
  assert.deepEqual(problemsOf(entry), []);
  assert.notDeepEqual(problemsOf(toEntry({ ...ANSWERS, url: 'example.org' }, '2026-12-14')), []);
});

test('characters that the browser leaves in an address are encoded too', () => {
  const sources = [
    { title: 'Example Board: list', url: 'https://example.org/a|b?filter[a]=1|2&x={y}^`z\\#part#two' },
  ];
  const entry = toEntry(
    { ...ANSWERS, url: 'https://example.org/api?page[size]=10&rate=5%', sources },
    '2026-12-14',
  );
  assert.equal(entry.url, 'https://example.org/api?page%5Bsize%5D=10&rate=5%25');
  assert.equal(
    entry.sources[0].url,
    'https://example.org/a%7Cb?filter%5Ba%5D=1%7C2&x=%7By%7D%5E%60z%5C#part%23two',
  );
  assert.deepEqual(problemsOf(entry), []);
  assert.equal(
    toEntry({ ...ANSWERS, url: 'https://example.org/%C3%B5?a=%20' }, '2026-12-14').url,
    'https://example.org/%C3%B5?a=%20',
  );
});

test('the form leaves out characters that cannot be seen', () => {
  const zeroWidth = String.fromCodePoint(0x200b);
  const entry = toEntry(
    { ...ANSWERS, name: `Sample${zeroWidth} API\nof the board`, org: 'Example\tBoard' },
    '2026-12-14',
  );
  assert.deepEqual([entry.name, entry.org], ['Sample API of the board', 'Example Board']);
  assert.deepEqual(problemsOf(entry), []);
});

test('the form names the same problems as the checks', () => {
  const text = { required: true, minLength: 20, maxLength: 30, name: 'description', type: 'textarea' };
  assert.equal(problemOfAnswer(text, ''), 'Fill in this field.');
  assert.equal(problemOfAnswer({ ...text, required: false }, ''), '');
  assert.equal(problemOfAnswer(text, 'Too short.'), 'Use at least 20 characters.');
  assert.equal(problemOfAnswer(text, 'x'.repeat(31)), 'Use up to 30 characters, counting the full stop.');
  assert.equal(problemOfAnswer(text, 'x'.repeat(30)), '');
  assert.equal(
    problemOfAnswer({ name: 'date', type: 'text', minLength: -1, maxLength: -1 }, '2026-02-31'),
    'Use a date that exists.',
  );

  const address = { type: 'url', dataset: { field: 'url' } };
  assert.equal(
    problemOfAnswer(address, 'https://example.org/?api_key=1'),
    'This address must not have a key or a signature.',
  );
  assert.equal(problemOfAnswer(address, 'https://printer.lan/'), 'This address must lead to a public host.');
  assert.equal(problemOfAnswer(address, 'https://example.org/'), '');
  assert.equal(
    problemOfAnswer(address, 'http://example.org/mcp', { type: 'mcp server' }),
    'The address of an MCP server starts with https://.',
  );
  assert.equal(problemOfAnswer(address, 'http://example.org/api', { type: 'API' }), '');
  assert.equal(problemOfAnswer(address, 'HTTPS://Example.org/mcp', { type: 'mcp' }), '');
  assert.equal(problemOfAnswer(address, 'https:example.org'), '');
  assert.equal(toEntry({ ...ANSWERS, url: 'https:example.org' }, '2026-12-14').url, 'https://example.org/');

  const type = { type: 'text', dataset: { field: 'type' } };
  assert.equal(problemOfAnswer(type, 'MCP endpoint'), 'Write "MCP" for the address of an MCP server.');
  assert.equal(problemOfAnswer(type, 'mcp server'), '');
  assert.equal(problemOfAnswer(type, 'REST API'), '');
});

test('the last word of a link is found without cutting a tag', () => {
  assert.deepEqual(splitLastWord('Open data (CSV)'), ['Open data ', '(CSV)']);
  assert.deepEqual(splitLastWord('see <code>a b</code>'), ['see <code>a b</code>', '']);
  for (let length = 8; length < 20; length += 1) {
    const [start, end] = splitLastWord(`https://example.org/?a=1&amp;b=${'1'.repeat(length)}`);
    assert.doesNotMatch(start, /&[a-z]*$/, `${start} | ${end}`);
    assert.doesNotMatch(end, /^[a-z]*;/, `${start} | ${end}`);
  }
  assert.equal(splitLastWord(`https://example.org/${'x'.repeat(50)}`)[1].length, 16);
});

test('a new day starts at midnight in Estonia', () => {
  for (const [now, date] of [
    ['2026-12-14T21:59:00Z', '2026-12-14'],
    ['2026-12-14T22:01:00Z', '2026-12-15'],
    ['2026-07-01T21:01:00Z', '2026-07-02'],
  ]) {
    mock.timers.enable({ apis: ['Date'], now: new Date(now) });
    assert.equal(todayInEstonia(), date);
    mock.timers.reset();
  }
});

test('the form finds a repeated row and a second address of an MCP server', () => {
  const server = (url) => ({ type: 'MCP server', url });
  const api = { type: 'API', url: 'https://example.org/api' };
  assert.deepEqual(problemsOfRows([server('https://example.org/mcp'), api, { type: '', url: '' }], 'type'), [
    '',
    '',
    '',
  ]);
  assert.deepEqual(
    problemsOfRows(
      [server('https://example.org/mcp'), server('https://example.org/b'), { type: 'mcp', url: '' }],
      'type',
    ),
    ['', 'An entry has one address of an MCP server at most.', ''],
  );
  const source = { title: 'Example Board: guide', url: 'https://example.org/guide' };
  const sameSource = { title: ' Example Board:  guide ', url: 'HTTPS://example.org/guide' };
  assert.deepEqual(problemsOfRows([source, sameSource, { ...source, title: 'Other' }], 'title'), [
    '',
    'This row repeats another one.',
    '',
  ]);
  assert.notDeepEqual(problemsOf(toEntry({ ...ANSWERS, sources: [source, source] }, '2026-12-14')), []);
});

test('a description is one sentence', () => {
  assert.ok(isOneSentence('Reads e.g. maps of andmed.eesti.ee and lists them.'));
  assert.ok(!isOneSentence('Reads maps. It also lists them.'));
  for (const sentence of [
    'Reads e.g. Estonian maps and lists them.',
    'Compares the data with that of the U.S. Census Bureau.',
    'Lists the archives of St. Petersburg that hold Estonian records.',
    'Shows the work of Dr. Tamm on speech synthesis.',
    'Made by A. Laigna as a sample of what the form accepts.',
    'Covers approx. Tallinn and its nearest municipalities.',
  ])
    assert.ok(isOneSentence(sentence), sentence);
  for (const text of [
    'Answers questions with AI. The answers name their sources.',
    'Lists tenders in the EU. It also lists awards.',
    'Works for version 1.2. Later versions need a key.',
    'Is it open? Yes, to everyone.',
    'Reads andmed.eesti.ee. It lists datasets.',
  ])
    assert.ok(!isOneSentence(text), text);
});
