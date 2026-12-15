import assert from 'node:assert/strict';
import dns from 'node:dns';
import { afterEach, beforeEach, mock, test } from 'node:test';
import { fetchWithRetry } from '../lib/http.js';
import { checkLink, checkLinks, collectLinks, excuseSilence } from '../lib/links.js';
import { fetchAllPages } from '../lib/portal/api.js';

const NO_WAIT = { pauseMs: 0 };

/**
 * Replaces fetch. Every call takes the next answer: a status, an error, a JSON body, or a redirect as a
 * status with the next address.
 */
function answerWith(...answers) {
  const calls = [];
  mock.method(globalThis, 'fetch', async (url, { method = 'GET' } = {}) => {
    calls.push(`${method} ${url}`);
    const answer = answers.length > 1 ? answers.shift() : answers[0];
    if (answer instanceof Error) throw answer;
    if (typeof answer === 'number') return new Response(null, { status: answer });
    if (Array.isArray(answer))
      return new Response(null, { status: answer[0], headers: { location: answer[1] } });
    return Response.json(answer);
  });
  return calls;
}

const resolveTo = (address) =>
  mock.method(dns.promises, 'lookup', async () => [{ address, family: address.includes(':') ? 6 : 4 }]);

const PUBLIC_NUMBER = '93.184.216.34';

/** Takes back every replacement between two cases, and keeps names resolving without the network. */
function startOver() {
  mock.restoreAll();
  resolveTo(PUBLIC_NUMBER);
}

beforeEach(() => resolveTo(PUBLIC_NUMBER));
afterEach(() => mock.restoreAll());

test('a request is repeated after a server error, but not after a missing page', async () => {
  const recovered = answerWith(503, new TypeError('fetch failed'), { ok: true });
  assert.deepEqual(await (await fetchWithRetry('https://example.org/', NO_WAIT)).json(), { ok: true });
  assert.equal(recovered.length, 3);
  startOver();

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

test('links are sorted into working, refused, silent and broken ones', async () => {
  answerWith(200);
  assert.deepEqual(await checkLink('https://example.org/', NO_WAIT), { state: 'ok', detail: 'HTTP 200' });
  startOver();

  const onlyGet = answerWith(405, 200);
  assert.equal((await checkLink('https://example.org/', NO_WAIT)).state, 'ok');
  assert.deepEqual(onlyGet, ['HEAD https://example.org/', 'GET https://example.org/']);
  startOver();

  answerWith(403);
  assert.equal((await checkLink('https://example.org/', NO_WAIT)).state, 'refused');
  startOver();

  const gone = answerWith(404);
  assert.deepEqual(await checkLink('https://example.org/', NO_WAIT), { state: 'broken', detail: 'HTTP 404' });
  assert.equal(gone.length, 2);
  startOver();

  answerWith(Object.assign(new TypeError('fetch failed'), { cause: { code: 'ENOTFOUND' } }));
  assert.deepEqual(await checkLink('https://example.org/', NO_WAIT), {
    state: 'broken',
    detail: 'ENOTFOUND',
  });
  startOver();

  answerWith(new DOMException('The operation was aborted due to timeout', 'TimeoutError'));
  assert.deepEqual(await checkLink('https://example.org/', NO_WAIT), {
    state: 'silent',
    detail: 'TimeoutError',
  });
  startOver();

  for (const code of ['UND_ERR_CONNECT_TIMEOUT', 'ECONNREFUSED']) {
    answerWith(Object.assign(new TypeError('fetch failed'), { cause: { code } }));
    assert.deepEqual(await checkLink('https://example.org/', NO_WAIT), { state: 'silent', detail: code });
    startOver();
  }

  answerWith(new TypeError('fetch failed'), 503);
  assert.deepEqual(await checkLink('https://example.org/', NO_WAIT), { state: 'broken', detail: 'HTTP 503' });
  startOver();

  mock.method(dns.promises, 'lookup', async () => {
    throw Object.assign(new Error('getaddrinfo ENOTFOUND'), { code: 'ENOTFOUND' });
  });
  assert.deepEqual(await checkLink('https://example.org/', NO_WAIT), {
    state: 'broken',
    detail: 'ENOTFOUND',
  });
});

test('a host that times out is given up like any silent host', async () => {
  answerWith(new DOMException('The operation was aborted due to timeout', 'TimeoutError'));
  const urls = ['https://example.org/1', 'https://example.org/2', 'https://example.org/3'];
  const results = await checkLinks(urls, (url) => checkLink(url, NO_WAIT));
  assert.deepEqual(
    results.map(({ detail }) => detail),
    ['TimeoutError', 'TimeoutError', 'not tried, as the host does not answer'],
  );
  assert.deepEqual(
    results.map(({ state }) => state),
    ['silent', 'silent', 'silent'],
  );
});

test('links that are not tried share the result of the host', async () => {
  const urls = [1, 2, 3].map((number) => `https://a.test/${number}`);
  for (const result of [
    { state: 'silent', detail: 'ETIMEDOUT' },
    { state: 'broken', detail: 'HTTP 503' },
  ]) {
    const results = await checkLinks(urls, async () => result);
    assert.deepEqual(results.at(-1), {
      url: urls[2],
      state: result.state,
      detail: 'not tried, as the host does not answer',
    });
  }
});

test('the silence of a host passes for half a year after a person opened it in a browser', () => {
  const silent = { state: 'silent', detail: 'UND_ERR_CONNECT_TIMEOUT' };
  const results = [
    { url: 'https://quiet.example.org/a', ...silent },
    { url: 'https://quiet.example.org/b', state: 'broken', detail: 'HTTP 404' },
    { url: 'https://other.example.org/', ...silent },
    { url: 'https://example.org/', state: 'ok', detail: 'HTTP 200' },
  ];
  const statesOn = (today, opened) =>
    excuseSilence(results, new Map([['quiet.example.org', opened]]), today).map(({ state }) => state);

  assert.deepEqual(statesOn('2026-12-15', '2026-12-15'), ['refused', 'broken', 'silent', 'ok']);
  assert.deepEqual(statesOn('2027-06-13', '2026-12-15'), ['refused', 'broken', 'silent', 'ok']);
  assert.deepEqual(statesOn('2027-06-14', '2026-12-15'), ['silent', 'broken', 'silent', 'ok']);
  assert.deepEqual(statesOn('2026-12-15', '2026-12-16'), ['silent', 'broken', 'silent', 'ok']);
  assert.deepEqual(excuseSilence(results, new Map(), '2026-12-15'), results);

  const [excused] = excuseSilence(results, new Map([['quiet.example.org', '2026-12-15']]), '2026-12-15');
  assert.equal(excused.detail, 'no answer, but a browser opened the host on 2026-12-15');
});

test('redirects are followed one by one, and only to public addresses', async () => {
  const moved = answerWith([301, '/new'], [302, 'https://www.example.org/page'], 200);
  assert.deepEqual(await checkLink('https://example.org/old', NO_WAIT), { state: 'ok', detail: 'HTTP 200' });
  assert.deepEqual(moved, [
    'HEAD https://example.org/old',
    'HEAD https://example.org/new',
    'HEAD https://www.example.org/page',
  ]);
  startOver();

  for (const target of [
    'http://192.168.1.1/reboot',
    'http://localhost:8080/',
    'https://printer.lan/',
    'ftp://example.org/',
  ]) {
    const calls = answerWith([302, target]);
    assert.deepEqual(await checkLink('https://example.org/', NO_WAIT), {
      state: 'broken',
      detail: 'redirects to an address that is not public',
    });
    assert.deepEqual(calls, ['HEAD https://example.org/', 'GET https://example.org/'], target);
    startOver();
  }

  for (const location of ['http://', 'https://exa mple.org/']) {
    answerWith([302, location]);
    assert.deepEqual(await checkLink('https://example.org/', NO_WAIT), {
      state: 'broken',
      detail: 'redirects to an address that cannot be read',
    });
    startOver();
  }

  const endless = answerWith([302, '/again']);
  assert.deepEqual(await checkLink('https://example.org/', NO_WAIT), {
    state: 'refused',
    detail: 'redirects without end',
  });
  assert.equal(endless.length, 22);
  startOver();

  const onlyHead = answerWith([302, 'http://backend:9008/sign-in'], 200);
  assert.deepEqual(await checkLink('https://example.org/api', NO_WAIT), { state: 'ok', detail: 'HTTP 200' });
  assert.deepEqual(onlyHead, ['HEAD https://example.org/api', 'GET https://example.org/api']);
});

test('a name that stands for a private number gets no request', async () => {
  for (const address of [
    '127.0.0.1',
    '10.1.2.3',
    '172.20.0.1',
    '192.168.1.10',
    '169.254.169.254',
    '192.0.2.1',
    '::1',
    'fd00::1',
    'fec0::1',
    '::ffff:10.0.0.1',
    '::7f00:1',
    '2002:c0a8:101::1',
    '2001:db8::1',
  ]) {
    resolveTo(address);
    const calls = answerWith(200);
    assert.deepEqual(
      await checkLink('https://example.org/', NO_WAIT),
      { state: 'broken', detail: 'leads to an address that is not public' },
      address,
    );
    assert.equal(calls.length, 0, address);
    startOver();
  }
  resolveTo('2606:2800:220:1:248:1893:25c8:1946');
  answerWith(200);
  assert.equal((await checkLink('https://example.org/', NO_WAIT)).state, 'ok');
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
  const details = ['TimeoutError', 'HTTP 503', 'ECONNRESET', 'ETIMEDOUT'];
  const results = await checkLinks(urls, async (url) => {
    asked.push(url);
    return slow.has(url)
      ? { state: 'broken', detail: details[asked.length % details.length] }
      : { state: 'ok', detail: 'HTTP 200' };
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

test('missing pages and refused addresses do not count as a silent host', async () => {
  const urls = [1, 2, 3, 4, 5].map((number) => `https://a.test/${number}`);
  const answers = [
    { state: 'broken', detail: 'HTTP 404' },
    { state: 'broken', detail: 'redirects to an address that cannot be read' },
    { state: 'broken', detail: 'redirects to an address that is not public' },
    { state: 'broken', detail: 'HTTP 410' },
    { state: 'ok', detail: 'HTTP 200' },
  ];
  const results = await checkLinks(urls, async (url) => answers[urls.indexOf(url)]);
  assert.deepEqual(
    results.map(({ detail }) => detail),
    answers.map(({ detail }) => detail),
  );
});
