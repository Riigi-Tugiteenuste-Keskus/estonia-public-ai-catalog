import { createHash } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';
import { HIDDEN_CHARACTER, MCP } from '../site/assets/scripts/entry.js';
import { leadsToPublicHost } from './hosts.js';
import { USER_AGENT } from './http.js';

/** Address of the MCP server of an entry, or null. An entry has one at most. */
export const mcpAddress = (entry) => entry.endpoints.find((endpoint) => endpoint.type === MCP)?.url ?? null;

const REQUEST_TIMEOUT_MS = 20_000;

/** Time for all requests to one server, so that a slow one cannot use up the run. */
const SERVER_TIMEOUT_MS = 60_000;

const MAX_ANSWER_LENGTH = 5_000_000;
const MAX_TOOL_PAGES = 20;
const MAX_TOOLS = 500;
const MAX_LABEL_LENGTH = 100;

/** Version of the protocol that the check asks for. A server answers with one that it supports. */
const PROTOCOL_VERSION = '2025-06-18';

/** Names as the protocol recommends them. The catalog publishes them, so other names are an error. */
const TOOL_NAME = /^[A-Za-z0-9_.-]{1,128}$/;

/** An address or an answer that breaks a rule of this check, which asking again would not change. */
class RuleError extends Error {}

/** A server can ask for an account with an error in an answer, in place of the status 401. */
const ASKS_FOR_SIGN_IN =
  /\b(?:unauthori[sz]ed|not authori[sz]ed|authori[sz]ation|unauthenticated|authenticat\w*|sign[- ]?in|log[- ]?in|api[- ]?key|credentials?|bearer token)\b/i;

/**
 * Answer of a server to a client that has not signed in.
 *
 * @typedef {object} ServerState
 * @property {'tools' | 'sign-in'} result Whether the server listed its tools, or asked the client to sign in.
 * @property {string} [server] Name that the server gives itself.
 * @property {string} [version]
 * @property {string} [protocol]
 * @property {Record<string, string>} [tools] Names of the tools, each with a fingerprint of its input.
 * @property {string} [wording] Fingerprint of what the tools tell a model about themselves.
 */

function parsed(text) {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/** Messages of the finished events in a text/event-stream. Events without JSON, such as a ping, are left out. */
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
    .map(parsed);

/** A server can send requests of its own on the same stream, and may use the same numbers for them. */
const isAnswerTo = (id) => (message) => message?.id === id && ('result' in message || 'error' in message);

/** Reads the answer to a request, which is JSON or one of the events in a stream that may stay open. */
async function readAnswer(response, id) {
  if (!response.body) return null;
  const isStream = response.headers.get('content-type')?.toLowerCase().startsWith('text/event-stream');
  const decoder = new TextDecoder();
  let text = '';
  for await (const chunk of response.body) {
    text += decoder.decode(chunk, { stream: true });
    if (text.length > MAX_ANSWER_LENGTH) throw new RuleError('The answer is too long');
    const answer = isStream && messagesOf(text).find(isAnswerTo(id));
    if (answer) return answer;
  }
  text += decoder.decode();
  return isStream ? messagesOf(`${text}\n\n`).find(isAnswerTo(id)) : parsed(text);
}

/** Lists in a JSON Schema whose order has no meaning. Some servers write them in another order every time. */
const UNORDERED = new Set(['required', 'enum', 'type']);

const byJson = (a, b) => (JSON.stringify(a) < JSON.stringify(b) ? -1 : 1);

/** JSON that is the same for values that mean the same. Without the wording, descriptions are left out. */
const canonicalJson = (value, { withWording }) =>
  JSON.stringify(value, (key, part) => {
    if (!withWording && key === 'description' && typeof part === 'string') return undefined;
    if (Array.isArray(part)) return UNORDERED.has(key) ? [...part].sort(byJson) : part;
    if (part === null || typeof part !== 'object') return part;
    return Object.fromEntries(Object.entries(part).sort(([a], [b]) => (a < b ? -1 : 1)));
  });

const digest = (text) => createHash('sha256').update(text).digest('hex').slice(0, 12);

/** Short code that changes when a tool wants other input. The order of keys and the wording do not matter. */
export const fingerprint = (inputSchema) => digest(canonicalJson(inputSchema ?? {}, { withWording: false }));

/** Short code that changes when a tool says something else to a model: its texts, its hints or its input. */
export const wordingOf = (tools) =>
  digest(
    canonicalJson(
      tools
        .map(({ name, title, description, inputSchema, annotations }) => ({
          name,
          title,
          description,
          inputSchema,
          annotations,
        }))
        .sort((a, b) => (a.name < b.name ? -1 : 1)),
      { withWording: true },
    ),
  );

/** A short text that a server gives about itself. The catalog publishes it, so anything else is an error. */
function label(value, what) {
  if (value === undefined || value === null) return undefined;
  const text = typeof value === 'number' ? String(value) : value;
  if (typeof text !== 'string' || text.length > MAX_LABEL_LENGTH || HIDDEN_CHARACTER.test(text)) {
    throw new RuleError(`The ${what} of the server is not a short text`);
  }
  return text;
}

/**
 * Opens a connection as an MCP client does and reads the list of tools. It calls no tool, sends no
 * password or key, and follows no redirect.
 *
 * @param {string} url
 * @returns {Promise<ServerState>}
 */
export async function inspectServer(url) {
  if (!url.startsWith('https://')) throw new RuleError('The address does not start with https://');
  if (!(await leadsToPublicHost(url))) throw new RuleError('The address does not lead to a public host');
  const deadline = AbortSignal.timeout(SERVER_TIMEOUT_MS);
  const session = {};

  const request = (method, message) =>
    fetch(url, {
      method,
      redirect: 'error',
      headers: {
        'user-agent': USER_AGENT,
        accept: 'application/json, text/event-stream',
        ...(message && { 'content-type': 'application/json' }),
        ...session,
      },
      body: message && JSON.stringify({ jsonrpc: '2.0', ...message }),
      signal: AbortSignal.any([deadline, AbortSignal.timeout(REQUEST_TIMEOUT_MS)]),
    });

  /** Sends a message. Returns the response when the server takes it, and null when it wants a sign-in. */
  const send = async (message) => {
    const response = await request('POST', message);
    if (response.ok) return response;
    await response.body?.cancel();
    // A 403 without this header is a refusal, for example by a firewall, and no request for an account.
    if (response.status === 401 || response.headers.has('www-authenticate')) return null;
    throw new Error(`HTTP ${response.status}`);
  };

  const ask = async (id, method, params) => {
    const response = await send({ id, method, params });
    if (!response) return null;
    const sessionId = response.headers.get('mcp-session-id');
    if (sessionId) session['mcp-session-id'] = sessionId;
    const answer = await readAnswer(response, id);
    const refusal = answer?.error && String(answer.error.message ?? 'an error without a text');
    if (refusal) {
      if (ASKS_FOR_SIGN_IN.test(refusal)) return null;
      throw new Error(refusal);
    }
    if (!answer?.result) throw new Error(`No answer to "${method}"`);
    return answer.result;
  };

  const listTools = async () => {
    const tools = [];
    let cursor;
    for (let page = 1; page === 1 || cursor; page += 1) {
      if (page > MAX_TOOL_PAGES) throw new RuleError('The list of tools does not end');
      const answer = await ask(page + 1, 'tools/list', cursor ? { cursor } : {});
      if (!answer) return null;
      if (!Array.isArray(answer.tools)) throw new RuleError('The answer has no list of tools');
      tools.push(...answer.tools);
      cursor = answer.nextCursor;
    }
    if (tools.length > MAX_TOOLS) throw new RuleError(`The server lists more than ${MAX_TOOLS} tools`);
    if (!tools.every((tool) => typeof tool?.name === 'string' && TOOL_NAME.test(tool.name))) {
      throw new RuleError('A tool has a name with other characters than letters, digits, "_", "-" and "."');
    }
    return tools;
  };

  try {
    const opened = await ask(1, 'initialize', {
      protocolVersion: PROTOCOL_VERSION,
      capabilities: {},
      clientInfo: { name: 'catalog-tools', version: '1.0' },
    });
    if (!opened) return { result: 'sign-in' };
    const protocol = label(opened.protocolVersion, 'protocol version');
    if (protocol) session['mcp-protocol-version'] = protocol;
    const noted = await send({ method: 'notifications/initialized' });
    await noted?.body?.cancel();

    const tools = await listTools();
    if (!tools) return { result: 'sign-in' };
    return {
      result: 'tools',
      server: label(opened.serverInfo?.name, 'name'),
      version: label(opened.serverInfo?.version, 'version'),
      protocol,
      tools: Object.fromEntries(
        tools.map((tool) => [tool.name, fingerprint(tool.inputSchema)]).sort(([a], [b]) => (a < b ? -1 : 1)),
      ),
      wording: wordingOf(tools),
    };
  } finally {
    // The protocol asks a client to end the session that it no longer needs.
    if (session['mcp-session-id']) {
      await request('DELETE').then(
        (response) => response.body?.cancel(),
        () => {},
      );
    }
  }
}

/** Text from a server as code in a Markdown report, where it can start no link, tag or line of its own. */
const code = (text) =>
  `\`${
    String(text)
      .replace(/[`\s]+/g, ' ')
      .trim()
      .slice(0, 200) || ' '
  }\``;

const codes = (texts) => texts.map(code).join(', ');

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
  const has = (state, name) => Object.hasOwn(state.tools ?? {}, name);
  const added = names(after).filter((name) => !has(before, name));
  const removed = names(before).filter((name) => !has(after, name));
  const changed = names(after).filter(
    (name) => has(before, name) && before.tools[name] !== after.tools[name],
  );
  return [
    before.server !== after.server && `calls itself ${code(after.server)}, not ${code(before.server)}`,
    added.length > 0 && `new tools: ${codes(added)}`,
    removed.length > 0 && `removed tools: ${codes(removed)}`,
    changed.length > 0 && `tools with other input: ${codes(changed)}`,
  ].filter(Boolean);
}

/** What a maintainer may want to look at, although the facts of the catalog still hold. */
const notesOf = (before, after) =>
  before?.wording && after.wording && before.wording !== after.wording
    ? ['its tools describe themselves in other words']
    : [];

const ATTEMPTS = 3;
const PAUSE_MS = 5000;

async function askServer(url, { inspect = inspectServer, pauseMs = PAUSE_MS }) {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return { state: await inspect(url) };
    } catch (error) {
      if (attempt === ATTEMPTS || error instanceof RuleError) {
        return { error: String(error.cause?.code ?? error.cause?.message ?? error.message) };
      }
      await sleep(pauseMs * attempt);
    }
  }
}

async function compareServer({ id, name, url }, recorded, { today, ...options }) {
  const before = recorded?.url === url ? recorded : undefined;
  const { state, error } = await askServer(url, options);
  const changes = error ? [`does not answer: ${code(error)}`] : changesOf(before, state);
  return {
    id,
    name,
    state,
    changes,
    notes: changes.length === 0 ? notesOf(before, state) : [],
    isSilent: Boolean(error),
    // A server that does not answer keeps the record that it has, also one of an earlier address.
    record: state ? { url, checked: today, ...state } : recorded,
  };
}

/**
 * Asks every server and compares the answers with the recorded ones. Servers of one host are asked one
 * after another, and hosts at the same time.
 *
 * @param {{ id: string, name: string, url: string }[]} servers
 * @param {Record<string, ServerState & { url: string, checked: string }>} recorded
 * @param {{ today: string, inspect?: (url: string) => Promise<ServerState>, pauseMs?: number }} options
 */
export async function compareServers(servers, recorded, options) {
  const hosts = Map.groupBy(servers, ({ url }) => new URL(url).host);
  const results = await Promise.all(
    [...hosts.values()].map(async (group) => {
      const done = [];
      for (const server of group) done.push(await compareServer(server, recorded[server.id], options));
      return done;
    }),
  );
  return results.flat().sort((a, b) => (a.id < b.id ? -1 : 1));
}
