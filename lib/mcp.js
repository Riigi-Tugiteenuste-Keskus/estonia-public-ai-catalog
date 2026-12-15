import { createHash } from 'node:crypto';
import { USER_AGENT } from './http.js';

const TIMEOUT_MS = 20_000;
const MAX_ANSWER_LENGTH = 5_000_000;
const MAX_TOOL_PAGES = 20;

/** Version of the protocol that the check asks for. A server answers with one that it supports. */
const PROTOCOL_VERSION = '2025-06-18';

/**
 * Answer of a server to a client that has not signed in.
 *
 * @typedef {object} ServerState
 * @property {'tools' | 'sign-in'} result Whether the server listed its tools, or asked the client to sign in.
 * @property {string} [server] Name that the server gives itself.
 * @property {string} [version]
 * @property {string} [protocol]
 * @property {Record<string, string>} [tools] Names of the tools, each with a fingerprint of its input.
 */

/** Messages of the finished events in a text/event-stream. */
const messagesOf = (stream) =>
  stream
    .split(/\r?\n\r?\n/)
    .slice(0, -1)
    .map((event) =>
      event
        .split(/\r?\n/)
        .filter((line) => line.startsWith('data:'))
        .map((line) => line.slice('data:'.length))
        .join('\n'),
    )
    .filter((data) => data.trim())
    .map((data) => JSON.parse(data));

/** Reads the answer to a request, which is JSON or one of the events in a stream that may stay open. */
async function readAnswer(response, id) {
  const isStream = response.headers.get('content-type')?.startsWith('text/event-stream');
  const decoder = new TextDecoder();
  let text = '';
  for await (const chunk of response.body) {
    text += decoder.decode(chunk, { stream: true });
    if (text.length > MAX_ANSWER_LENGTH) throw new Error('The answer is too long');
    const answer = isStream && messagesOf(text).find((message) => message.id === id);
    if (answer) return answer;
  }
  return isStream ? messagesOf(`${text}\n\n`).find((message) => message.id === id) : JSON.parse(text);
}

const canonicalJson = (value) =>
  JSON.stringify(value, (key, part) => {
    if (key === 'description' && typeof part === 'string') return undefined;
    if (part === null || typeof part !== 'object' || Array.isArray(part)) return part;
    return Object.fromEntries(Object.entries(part).sort(([a], [b]) => (a < b ? -1 : 1)));
  });

/** Short code that changes when a tool wants other input. The order of keys and the wording do not matter. */
export const fingerprint = (inputSchema) =>
  createHash('sha256')
    .update(canonicalJson(inputSchema ?? {}))
    .digest('hex')
    .slice(0, 12);

/**
 * Opens a connection as an MCP client does and reads the list of tools. It calls no tool, sends no
 * password or key, and follows no redirect.
 *
 * @param {string} url
 * @returns {Promise<ServerState>}
 */
export async function inspectServer(url) {
  if (!url.startsWith('https://')) throw new Error('The address does not start with https://');
  const session = {};

  /** Sends a message. Returns the response when the server takes it, and null when it wants a sign-in. */
  const send = async (message) => {
    const response = await fetch(url, {
      method: 'POST',
      redirect: 'error',
      headers: {
        'user-agent': USER_AGENT,
        accept: 'application/json, text/event-stream',
        'content-type': 'application/json',
        ...session,
      },
      body: JSON.stringify({ jsonrpc: '2.0', ...message }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (response.ok) return response;
    await response.body?.cancel();
    // A 403 without this header is a refusal, for example by a firewall, and no request for an account.
    if (response.status === 401 || response.headers.has('www-authenticate')) return null;
    throw new Error(`HTTP ${response.status}`);
  };

  const ask = async (id, method, params) => {
    const response = await send({ id, method, params });
    if (!response) return null;
    const answer = await readAnswer(response, id);
    if (!answer?.result) throw new Error(answer?.error?.message ?? `No answer to "${method}"`);
    const sessionId = response.headers.get('mcp-session-id');
    if (sessionId) session['mcp-session-id'] = sessionId;
    return answer.result;
  };

  const opened = await ask(1, 'initialize', {
    protocolVersion: PROTOCOL_VERSION,
    capabilities: {},
    clientInfo: { name: 'catalog-tools', version: '1.0' },
  });
  if (!opened) return { result: 'sign-in' };
  session['mcp-protocol-version'] = opened.protocolVersion;
  const opening = await send({ method: 'notifications/initialized' });
  await opening?.body?.cancel();

  const tools = [];
  let cursor;
  for (let page = 1; page === 1 || cursor; page += 1) {
    if (page > MAX_TOOL_PAGES) throw new Error('The list of tools does not end');
    const list = await ask(page + 1, 'tools/list', cursor ? { cursor } : {});
    if (!list) return { result: 'sign-in' };
    tools.push(...list.tools);
    cursor = list.nextCursor;
  }
  return {
    result: 'tools',
    server: opened.serverInfo?.name,
    version: opened.serverInfo?.version,
    protocol: opened.protocolVersion,
    tools: Object.fromEntries(
      tools.map((tool) => [tool.name, fingerprint(tool.inputSchema)]).sort(([a], [b]) => (a < b ? -1 : 1)),
    ),
  };
}

/** Names come from other servers, so they are quoted in a form that cannot break a line or a table. */
const list = (names) => names.map((name) => JSON.stringify(name)).join(', ');

/**
 * Compares a server with its last recorded state. A new version number alone is not a change.
 *
 * @param {ServerState | undefined} before
 * @param {ServerState} after
 * @returns {string[]}
 */
export function changesOf(before, after) {
  if (!before) return ['has no recorded state yet'];
  if (before.result !== after.result)
    return [after.result === 'sign-in' ? 'now asks for a sign-in' : 'lists its tools without a sign-in'];
  const names = (state) => Object.keys(state.tools ?? {});
  const added = names(after).filter((name) => !before.tools[name]);
  const removed = names(before).filter((name) => !after.tools[name]);
  const changed = names(after).filter(
    (name) => before.tools[name] && before.tools[name] !== after.tools[name],
  );
  return [
    before.server !== after.server && `calls itself ${list([after.server])}, not ${list([before.server])}`,
    added.length > 0 && `new tools: ${list(added)}`,
    removed.length > 0 && `removed tools: ${list(removed)}`,
    changed.length > 0 && `tools with other input: ${list(changed)}`,
  ].filter(Boolean);
}
