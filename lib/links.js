import { setTimeout as sleep } from 'node:timers/promises';
import { USER_AGENT } from './http.js';

const TIMEOUT_MS = 30_000;
const ATTEMPTS = 3;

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

/** @returns {Promise<{ state: 'ok' | 'refused' | 'broken', detail: string }>} */
export async function checkLink(url) {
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
        detail = error.cause?.code ?? error.name;
      }
    }
    if (attempt < ATTEMPTS) await sleep(2000 * attempt);
  }
  return { state: 'broken', detail };
}

/** Runs a task for every item, one at a time per host and at most "limit" hosts at once. */
export async function forEachByHost(urls, limit, task) {
  const hosts = new Map();
  for (const url of urls) {
    const { host } = new URL(url);
    hosts.set(host, [...(hosts.get(host) ?? []), url]);
  }
  const queue = [...hosts.values()];
  const worker = async () => {
    for (let group = queue.shift(); group; group = queue.shift()) for (const url of group) await task(url);
  };
  await Promise.all(Array.from({ length: limit }, worker));
}
