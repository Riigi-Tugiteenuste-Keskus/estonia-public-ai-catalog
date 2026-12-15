import assert from 'node:assert/strict';
import { mock, test } from 'node:test';
import { loadCatalog, loadTaxonomy } from '../lib/catalog.js';
import { readJson } from '../lib/files.js';
import { fromRoot } from '../lib/paths.js';
import { validateEntries } from '../lib/validate.js';
import { isOneSentence, todayInEstonia, toEntry, toFile, toId } from '../site/assets/scripts/entry.js';
import { splitLastWord } from '../site/assets/scripts/register-rows.js';
import { byRelevance, matchesTerms, normalize, toTerms } from '../site/assets/scripts/search.js';
import { searchText } from '../site/components.js';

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

test('people find entries in Estonian, by institution and by site', async () => {
  const { entries, taxonomy } = await loadCatalog();
  const find = (query) =>
    entries
      .filter((entry) => matchesTerms(normalize(searchText(entry, taxonomy)), toTerms(query)))
      .map(({ id }) => id);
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
    entry('register', 'The register'),
  ];
  const order = (query) => [...sample].sort(byRelevance(toTerms(query))).map(({ id }) => id);
  assert.deepEqual(order('register'), [
    'register',
    'official',
    'popular',
    'community',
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

test('a description is one sentence', () => {
  assert.ok(isOneSentence('Reads e.g. maps of andmed.eesti.ee and lists them.'));
  assert.ok(!isOneSentence('Reads maps. It also lists them.'));
});
