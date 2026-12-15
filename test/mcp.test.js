import assert from 'node:assert/strict';
import { afterEach, mock, test } from 'node:test';
import { changesOf, fingerprint, inspectServer } from '../lib/mcp.js';

const URL = 'https://example.org/mcp';
const OPENED = { protocolVersion: '2025-06-18', serverInfo: { name: 'sample', version: '1.0' } };
const tool = (name, inputSchema = { type: 'object' }) => ({ name, inputSchema });

const json = (id, result, headers) => Response.json({ jsonrpc: '2.0', id, result }, { headers });

/** Stream of events that the server leaves open after its answer. */
function openStream(...events) {
  const body = new ReadableStream({
    start(controller) {
      for (const event of events) controller.enqueue(new TextEncoder().encode(event));
    },
  });
  return new Response(body, { headers: { 'content-type': 'text/event-stream; charset=utf-8' } });
}

/** Replaces fetch with a server that answers by method. Returns the requests that it got. */
function serve(answers) {
  const requests = [];
  mock.method(globalThis, 'fetch', async (url, { body, headers, ...init }) => {
    const message = JSON.parse(body);
    requests.push({ url, ...init, headers, message });
    const answer = answers[message.method];
    return answer ? answer(message) : new Response(null, { status: 202 });
  });
  return requests;
}

afterEach(() => mock.restoreAll());

test('the check reads the name and the tools of a server, and calls no tool', async () => {
  const requests = serve({
    initialize: ({ id }) => json(id, OPENED, { 'mcp-session-id': 'abc' }),
    'tools/list': ({ id, params }) =>
      params.cursor
        ? json(id, { tools: [tool('a')] })
        : json(id, { tools: [tool('c'), tool('b')], nextCursor: 'more' }),
  });
  const state = await inspectServer(URL);
  assert.deepEqual(
    [state.result, state.server, state.version, state.protocol],
    ['tools', 'sample', '1.0', '2025-06-18'],
  );
  assert.deepEqual(Object.keys(state.tools), ['a', 'b', 'c']);
  assert.deepEqual(
    requests.map(({ message }) => message.method),
    ['initialize', 'notifications/initialized', 'tools/list', 'tools/list'],
  );
  assert.ok(requests.every(({ redirect, headers }) => redirect === 'error' && !('authorization' in headers)));
  assert.equal(requests.at(-1).headers['mcp-session-id'], 'abc');
});

test('an answer can come in a stream that stays open, after other messages', async () => {
  const event = (message) =>
    `event: message\r\ndata: ${JSON.stringify({ jsonrpc: '2.0', ...message })}\r\n\r\n`;
  serve({
    initialize: ({ id }) => {
      const answer = event({ id, result: OPENED });
      return openStream(event({ method: 'notifications/message' }), answer.slice(0, 30), answer.slice(30));
    },
    'tools/list': ({ id }) => openStream(event({ id, result: { tools: [tool('a')] } })),
  });
  assert.deepEqual(Object.keys((await inspectServer(URL)).tools), ['a']);
});

test('a server may ask for a sign-in at the start or before it lists its tools', async () => {
  const refuse = () => new Response('Unauthorized', { status: 401 });
  serve({ initialize: refuse });
  assert.deepEqual(await inspectServer(URL), { result: 'sign-in' });
  mock.restoreAll();

  const forbid = () => new Response(null, { status: 403, headers: { 'www-authenticate': 'Bearer' } });
  serve({ initialize: ({ id }) => json(id, OPENED), 'tools/list': forbid });
  assert.deepEqual(await inspectServer(URL), { result: 'sign-in' });
});

test('wrong, endless and unsafe answers are errors', async () => {
  await assert.rejects(inspectServer('http://example.org/mcp'), /https/);

  for (const status of [403, 404]) {
    serve({ initialize: () => new Response('Blocked', { status }) });
    await assert.rejects(inspectServer(URL), new RegExp(`HTTP ${status}`));
    mock.restoreAll();
  }

  serve({ initialize: ({ id }) => Response.json({ id, error: { code: -32600, message: 'Not supported' } }) });
  await assert.rejects(inspectServer(URL), /Not supported/);
  mock.restoreAll();

  serve({ initialize: ({ id }) => json(id, { ...OPENED, filler: 'x'.repeat(5_000_001) }) });
  await assert.rejects(inspectServer(URL), /too long/);
  mock.restoreAll();

  serve({
    initialize: ({ id }) => json(id, OPENED),
    'tools/list': ({ id }) => json(id, { tools: [], nextCursor: 'again' }),
  });
  await assert.rejects(inspectServer(URL), /does not end/);
});

test('a fingerprint changes with the input of a tool, and not with its wording', () => {
  const input = { type: 'object', properties: { query: { type: 'string', description: 'Words' } } };
  const reworded = { properties: { query: { description: 'Terms', type: 'string' } }, type: 'object' };
  assert.equal(fingerprint(input), fingerprint(reworded));
  assert.notEqual(fingerprint(input), fingerprint({ ...input, required: ['query'] }));

  const named = (name) => ({ type: 'object', properties: { [name]: { type: 'string' } } });
  assert.notEqual(fingerprint(named('description')), fingerprint({ type: 'object', properties: {} }));
});

test('changes of a server are told apart from a new version', () => {
  const before = { result: 'tools', server: 'sample', version: '1.0', tools: { a: '1', b: '2', c: '3' } };
  assert.deepEqual(changesOf(before, { ...before, version: '2.0' }), []);
  assert.deepEqual(changesOf(before, { ...before, server: 'other', tools: { b: '2', c: '4', d: '5' } }), [
    'calls itself "other", not "sample"',
    'new tools: "d"',
    'removed tools: "a"',
    'tools with other input: "c"',
  ]);
  assert.deepEqual(changesOf(before, { result: 'sign-in' }), ['now asks for a sign-in']);
  assert.deepEqual(changesOf({ result: 'sign-in' }, before), ['lists its tools without a sign-in']);
  assert.deepEqual(changesOf(undefined, before), ['has no recorded state yet']);
});

test('a name from a server cannot start a line of its own in the report', () => {
  const before = { result: 'tools', server: 'sample', tools: {} };
  const [change] = changesOf(before, { ...before, tools: { 'x\n::error::y': '1' } });
  assert.equal(change, 'new tools: "x\\n::error::y"');
});
