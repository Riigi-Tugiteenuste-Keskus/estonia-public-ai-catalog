import { setTimeout as sleep } from 'node:timers/promises';
import { USER_AGENT } from './http.js';

const TIMEOUT_MS = 20_000;
const ATTEMPTS = 3;
const PAUSE_MS = 2000;
const HOSTS_AT_ONCE = 16;

/** Links in a row that may stay without an answer before the host is given up. */
const MAX_UNANSWERED = 2;

/** What fetch says when a site redirects without end, because it waits for a cookie. */
const ENDLESS_REDIRECT = 'redirect count exceeded';

/** Requests to a page, tried in this order. Some sites answer 404 to clients that do not ask for HTML. */
const PAGE_REQUESTS = ['HEAD', 'GET'].map((method) => ({
  method,
  headers: { accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8' },
}));

/** An MCP server has no page, so it gets the first message of an MCP client. */
const MCP_REQUESTS = [
  {
    method: 'POST',
    headers: { accept: 'application/json, text/event-stream', 'content-type': 'application/json' },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: {
        protocolVersion: '2025-06-18',
        capabilities: {},
        clientInfo: { name: 'catalog-tools', version: '1.0' },
      },
    }),
  },
];

/**
 * Answers of a working address that refuses this kind of request: APIs that need parameters or
 * another method, rate limits, and web protection (520).
 */
const REFUSED = new Set([400, 401, 403, 405, 406, 415, 422, 429, 520]);

const MARKDOWN_LINK = /\]\((https?:\/\/[^\s)]+)\)/g;

/** Groups the places that use an address: Map of address to a list of places. */
export function collectLinks({ entries, documents }) {
  const links = new Map();
  const add = (url, place) => {
    const [address] = url.split('#');
    links.set(address, [...new Set([...(links.get(address) ?? []), place])]);
  };
  for (const entry of entries) {
    add(entry.url, entry.id);
    for (const { url } of [...entry.endpoints, ...entry.sources]) add(url, entry.id);
  }
  for (const { file, text } of documents) {
    for (const [, url] of text.matchAll(MARKDOWN_LINK)) add(url, file);
  }
  return links;
}

async function request(url, init) {
  const response = await fetch(url, {
    ...init,
    headers: { 'user-agent': USER_AGENT, ...init.headers },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  await response.body?.cancel();
  return response.status;
}

/**
 * @typedef {{ state: 'ok' | 'refused' | 'broken', detail: string }} LinkResult
 *
 * @param {string} url
 * @param {{ pauseMs?: number, requests?: RequestInit[] }} [options] The last request decides about a refusal.
 * @returns {Promise<LinkResult>}
 */
export async function checkLink(url, { pauseMs = PAUSE_MS, requests = PAGE_REQUESTS } = {}) {
  let detail = '';
  for (let attempt = 1; attempt <= ATTEMPTS; attempt += 1) {
    for (const init of requests) {
      const isLast = init === requests.at(-1);
      try {
        const status = await request(url, init);
        detail = `HTTP ${status}`;
        if (status < 400) return { state: 'ok', detail };
        if (isLast && REFUSED.has(status)) return { state: 'refused', detail };
        if (isLast && (status === 404 || status === 410)) return { state: 'broken', detail };
      } catch (error) {
        detail = error.cause?.code ?? error.cause?.message ?? error.name;
        if (isLast && detail === ENDLESS_REDIRECT) return { state: 'refused', detail };
      }
    }
    if (attempt < ATTEMPTS) await sleep(pauseMs * attempt);
  }
  return { state: 'broken', detail };
}

export const checkMcpServer = (url, options) => checkLink(url, { ...options, requests: MCP_REQUESTS });

/**
 * Checks the links of a host one after another, and several hosts at once. When a host does not answer,
 * its other links are not tried, as they would only use up the time.
 *
 * @param {string[]} urls
 * @param {(url: string) => Promise<LinkResult>} [check]
 * @returns {Promise<(LinkResult & { url: string })[]>}
 */
export async function checkLinks(urls, check = checkLink) {
  const hosts = new Map();
  for (const url of urls) {
    const { host } = new URL(url);
    hosts.set(host, [...(hosts.get(host) ?? []), url]);
  }
  const results = [];
  const queue = [...hosts.values()];
  const worker = async () => {
    for (let group = queue.shift(); group; group = queue.shift()) {
      let unanswered = 0;
      for (const url of group) {
        if (unanswered === MAX_UNANSWERED) {
          results.push({ url, state: 'broken', detail: 'not tried, as the host does not answer' });
          continue;
        }
        const result = await check(url);
        unanswered = /timeout/i.test(result.detail) ? unanswered + 1 : 0;
        results.push({ url, ...result });
      }
    }
  };
  await Promise.all(Array.from({ length: HOSTS_AT_ONCE }, worker));
  return results;
}
