import { setTimeout as sleep } from 'node:timers/promises';
import { USER_AGENT } from './http.js';

const TIMEOUT_MS = 20_000;
const ATTEMPTS = 3;
const PAUSE_MS = 2000;
const HOSTS_AT_ONCE = 16;

/** Links in a row that may stay without an answer before the host is given up. */
const MAX_UNANSWERED = 2;

/** Error message of fetch when a site redirects without end, because it waits for a cookie. */
const ENDLESS_REDIRECT = 'redirect count exceeded';

/** Some sites answer 404 to clients that do not ask for HTML. */
const ACCEPT = 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8';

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

async function request(url, method) {
  const response = await fetch(url, {
    method,
    headers: { 'user-agent': USER_AGENT, accept: ACCEPT },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  await response.body?.cancel();
  return response.status;
}

/**
 * @typedef {{ state: 'ok' | 'refused' | 'broken', detail: string }} LinkResult
 *
 * @param {string} url
 * @param {{ pauseMs?: number }} [options]
 * @returns {Promise<LinkResult>}
 */
export async function checkLink(url, { pauseMs = PAUSE_MS } = {}) {
  let detail = '';
  for (let attempt = 1; attempt <= ATTEMPTS; attempt += 1) {
    for (const method of ['HEAD', 'GET']) {
      try {
        const status = await request(url, method);
        detail = `HTTP ${status}`;
        if (status < 400) return { state: 'ok', detail };
        if (method === 'GET' && REFUSED.has(status)) return { state: 'refused', detail };
        if (method === 'GET' && (status === 404 || status === 410)) return { state: 'broken', detail };
      } catch (error) {
        detail = error.cause?.code ?? error.cause?.message ?? error.name;
        if (method === 'GET' && detail === ENDLESS_REDIRECT) return { state: 'refused', detail };
      }
    }
    if (attempt < ATTEMPTS) await sleep(pauseMs * attempt);
  }
  return { state: 'broken', detail };
}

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
