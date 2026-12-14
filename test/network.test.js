import assert from 'node:assert/strict';
import { afterEach, mock, test } from 'node:test';
import { fetchWithRetry } from '../lib/http.js';
import { checkLink, checkLinks, checkMcpServer, collectLinks } from '../lib/links.js';
import { fetchAllPages } from '../lib/portal/api.js';

const NO_WAIT = { pauseMs: 0 };

/** Replaces fetch. Every call takes the next answer: a status, an error or a JSON body. */
function answerWith(...answers) {
  const calls = [];
  mock.method(globalThis, 'fetch', async (url, { method = 'GET' } = {}) => {
    calls.push(`${method} ${url}`);
    const answer = answers.length > 1 ? answers.shift() : answers[0];
    if (answer instanceof Error) throw answer;
    if (typeof answer === 'number') return new Response(null, { status: answer });
    return Response.json(answer);
  });
  return calls;
}

afterEach(() => mock.restoreAll());

test('a request is repeated after a server error, but not after a missing page', async () => {
  const recovered = answerWith(503, new TypeError('fetch failed'), { ok: true });
  assert.deepEqual(await (await fetchWithRetry('https://example.org/', NO_WAIT)).json(), { ok: true });
  assert.equal(recovered.length, 3);
  mock.restoreAll();

  const missing = answerWith(404);
  await assert.rejects(
    fetchWithRetry('https://example.org/', NO_WAIT),
    /HTTP 404 for https:\/\/example\.org\//,
  );
  assert.equal(missing.length, 1);
});

test('a request fails after the last attempt', async () => {
  const calls = answerWith(500);
  await assert.rejects(fetchWithRetry('https://example.org/', { attempts: 3, ...NO_WAIT }), /HTTP 500/);
  assert.equal(calls.length, 3);
});

test('a record that moves to another page during the run is found in a second pass', async () => {
  const page = (...ids) => ({ data: ids.map((id) => ({ id })), metadata: { total: 5 } });
  const calls = answerWith(
    page('a', 'b'),
    page('b', 'c'),
    page('d'),
    page('a', 'b'),
    page('c', 'd'),
    page('e'),
  );
  const records = await fetchAllPages('/api/things', { pageSize: 2, idField: 'id', ...NO_WAIT });
  assert.deepEqual(
    records.map((record) => record.id),
    ['a', 'b', 'c', 'd', 'e'],
  );
  assert.equal(calls.length, 6);
  assert.ok(calls[2].endsWith('/api/things?limit=2&page=3'));
});

test('an incomplete list is an error', async () => {
  answerWith({ data: [{ id: 'a' }], metadata: { total: 3 } });
  await assert.rejects(
    fetchAllPages('/api/things', { pageSize: 2, idField: 'id', ...NO_WAIT }),
    /only 1 of 3 records were read/,
  );
  answerWith({ data: [{ id: 'a' }], metadata: {} });
  await assert.rejects(
    fetchAllPages('/api/things', { pageSize: 2, idField: 'id', ...NO_WAIT }),
    /only 1 of undefined records were read/,
  );
});

test('links are sorted into working, refused and broken ones', async () => {
  answerWith(200);
  assert.deepEqual(await checkLink('https://example.org/', NO_WAIT), { state: 'ok', detail: 'HTTP 200' });
  mock.restoreAll();

  const onlyGet = answerWith(405, 200);
  assert.equal((await checkLink('https://example.org/', NO_WAIT)).state, 'ok');
  assert.deepEqual(onlyGet, ['HEAD https://example.org/', 'GET https://example.org/']);
  mock.restoreAll();

  answerWith(403);
  assert.equal((await checkLink('https://example.org/', NO_WAIT)).state, 'refused');
  mock.restoreAll();

  const gone = answerWith(404);
  assert.deepEqual(await checkLink('https://example.org/', NO_WAIT), { state: 'broken', detail: 'HTTP 404' });
  assert.equal(gone.length, 2);
  mock.restoreAll();

  answerWith(Object.assign(new TypeError('fetch failed'), { cause: { code: 'ENOTFOUND' } }));
  assert.deepEqual(await checkLink('https://example.org/', NO_WAIT), {
    state: 'broken',
    detail: 'ENOTFOUND',
  });
  mock.restoreAll();

  answerWith(Object.assign(new TypeError('fetch failed'), { cause: new Error('redirect count exceeded') }));
  assert.equal((await checkLink('https://example.org/', NO_WAIT)).state, 'refused');
});

test('an MCP server gets the first message of a client, because it has no page', async () => {
  for (const [status, state] of [
    [200, 'ok'],
    [401, 'refused'],
    [404, 'broken'],
  ]) {
    const calls = answerWith(status);
    assert.equal((await checkMcpServer('https://example.org/mcp', NO_WAIT)).state, state);
    assert.deepEqual(calls, ['POST https://example.org/mcp']);
    mock.restoreAll();
  }
});

test('links are collected once, with every place that uses them', () => {
  const entry = {
    id: 'one',
    url: 'https://example.org/a#part',
    endpoints: [{ url: 'https://example.org/api' }],
    sources: [{ url: 'https://example.org/a' }],
  };
  const documents = [{ file: 'README.md', text: 'See [a](https://example.org/a) and [local](docs/x.md).' }];
  assert.deepEqual(
    [...collectLinks({ entries: [entry], documents })],
    [
      ['https://example.org/a', ['one', 'README.md']],
      ['https://example.org/api', ['one']],
    ],
  );
});

test('a host gets one request at a time', async () => {
  const active = new Map();
  const results = await checkLinks(
    ['https://a.test/1', 'https://b.test/1', 'https://a.test/2'],
    async (url) => {
      const { host } = new URL(url);
      active.set(host, (active.get(host) ?? 0) + 1);
      assert.equal(active.get(host), 1);
      await new Promise((resolve) => setImmediate(resolve));
      active.set(host, active.get(host) - 1);
      return { state: 'ok', detail: 'HTTP 200' };
    },
  );
  assert.deepEqual(results.map(({ url }) => url).sort(), [
    'https://a.test/1',
    'https://a.test/2',
    'https://b.test/1',
  ]);
});

test('a host that does not answer is given up, and one slow page is not enough for that', async () => {
  const slow = new Set(['https://a.test/1', 'https://a.test/2', 'https://b.test/1']);
  const urls = [...slow, 'https://a.test/3', 'https://b.test/2', 'https://b.test/3'];
  const asked = [];
  const results = await checkLinks(urls, async (url) => {
    asked.push(url);
    return slow.has(url) ? { state: 'broken', detail: 'TimeoutError' } : { state: 'ok', detail: 'HTTP 200' };
  });
  assert.deepEqual(
    urls.filter((url) => !asked.includes(url)),
    ['https://a.test/3'],
  );
  assert.deepEqual(
    results.find(({ url }) => url === 'https://a.test/3'),
    { url: 'https://a.test/3', state: 'broken', detail: 'not tried, as the host does not answer' },
  );
});
