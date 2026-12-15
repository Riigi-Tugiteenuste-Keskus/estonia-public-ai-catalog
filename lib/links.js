import { readdir, readFile } from 'node:fs/promises';
import { setTimeout as sleep } from 'node:timers/promises';
import { daysBefore, REVIEW_AFTER_DAYS } from './age.js';
import { leadsToPublicHost } from './hosts.js';
import { USER_AGENT } from './http.js';
import { fromRoot } from './paths.js';

/** Hosts that a person opened in a browser after they gave no answer to the check, each with the day. */
export const LINK_CHECKS = 'data/link-checks.json';

const TIMEOUT_MS = 20_000;
const ATTEMPTS = 3;
const PAUSE_MS = 2000;
const HOSTS_AT_ONCE = 16;

/** Links in a row that may stay without an answer before the host is given up. */
const MAX_UNANSWERED = 2;

/** A site that redirects more often than this waits for a cookie, and never gets to an answer. */
const MAX_REDIRECTS = 10;
const ENDLESS_REDIRECT = 'redirects without end';

const NOT_PUBLIC = 'an address that is not public';
const UNREADABLE_REDIRECT = 'redirects to an address that cannot be read';

/** Some sites answer 404 to clients that do not ask for HTML. */
const ACCEPT = 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8';

/**
 * Answers of a working address that refuses this kind of request: APIs that need parameters or
 * another method, rate limits, and web protection (520).
 */
const REFUSED = new Set([400, 401, 403, 405, 406, 415, 422, 429, 520]);

/**
 * What a request ends with when nothing answers at the other end. A server that is gone gives these, and
 * so does a firewall that keeps out the network of the check, so only a person can tell the two apart.
 */
const SILENCE = new Set([
  'ECONNREFUSED',
  'ECONNRESET',
  'EHOSTUNREACH',
  'ENETUNREACH',
  'ETIMEDOUT',
  'TimeoutError',
  'UND_ERR_CONNECT_TIMEOUT',
  'UND_ERR_SOCKET',
]);

const MARKDOWN_LINK = /\]\((https?:\/\/[^\s)]+)\)/g;

/** The documents whose links are checked: the ones at the root and the guides. */
export async function readDocuments() {
  const guides = (await readdir(fromRoot('docs')))
    .filter((file) => file.endsWith('.md'))
    .map((file) => `docs/${file}`);
  const root = (await readdir(fromRoot())).filter((file) => file.endsWith('.md'));
  return Promise.all(
    [...root, ...guides].map(async (file) => ({ file, text: await readFile(fromRoot(file), 'utf8') })),
  );
}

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

/**
 * Asks an address and follows its redirects one by one, so that every address gets a look before it gets
 * a request. Returns the last status, or the result when the way ends earlier.
 *
 * @returns {Promise<{ status: number } | LinkResult>}
 */
async function request(url, method) {
  const signal = AbortSignal.timeout(TIMEOUT_MS);
  let address = url;
  for (let step = 0; step <= MAX_REDIRECTS; step += 1) {
    if (!(await leadsToPublicHost(address))) {
      return { state: 'broken', detail: `${step === 0 ? 'leads' : 'redirects'} to ${NOT_PUBLIC}` };
    }
    const response = await fetch(address, {
      method,
      redirect: 'manual',
      headers: { 'user-agent': USER_AGENT, accept: ACCEPT },
      signal,
    });
    await response.body?.cancel();
    const next = response.status >= 300 && response.status < 400 && response.headers.get('location');
    if (!next) return { status: response.status };
    if (!URL.canParse(next, address)) return { state: 'broken', detail: UNREADABLE_REDIRECT };
    address = new URL(next, address).href;
  }
  return { state: 'refused', detail: ENDLESS_REDIRECT };
}

/** A word for a failed request. A timeout has a number as its code, so only texts are taken. */
const reasonOf = (error) =>
  [error?.cause?.code, error?.code, error?.cause?.message, error?.name].find(
    (value) => typeof value === 'string',
  ) ?? String(error);

/**
 * @typedef {{ state: 'ok' | 'refused' | 'silent' | 'broken', detail: string }} LinkResult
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
        const { status, ...result } = await request(url, method);
        // Some sites send only HEAD requests to a wrong place, so the way of a GET request decides.
        if (result.state && method === 'GET') return result;
        detail = result.detail ?? `HTTP ${status}`;
        if (result.state) continue;
        if (status < 400) return { state: 'ok', detail };
        if (method === 'GET' && REFUSED.has(status)) return { state: 'refused', detail };
        if (method === 'GET' && (status === 404 || status === 410)) return { state: 'broken', detail };
      } catch (error) {
        detail = reasonOf(error);
      }
    }
    if (attempt < ATTEMPTS) await sleep(pauseMs * attempt);
  }
  return { state: SILENCE.has(detail) ? 'silent' : 'broken', detail };
}

/** True when a host gave no page and no refusal: it was silent, could not be found or failed itself. */
const gaveNoAnswer = ({ state, detail }) =>
  state === 'silent' || (state === 'broken' && !/^(?:HTTP 4|leads to|redirects to)/.test(detail));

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
      let last;
      for (const url of group) {
        if (unanswered === MAX_UNANSWERED) {
          results.push({ url, state: last.state, detail: 'not tried, as the host does not answer' });
          continue;
        }
        last = await check(url);
        unanswered = gaveNoAnswer(last) ? unanswered + 1 : 0;
        results.push({ url, ...last });
      }
    }
  };
  await Promise.all(Array.from({ length: HOSTS_AT_ONCE }, worker));
  return results;
}

/**
 * Lets the silence of a host pass after a person has opened the host in a browser, for as long as an
 * entry may go without a review.
 *
 * @param {(LinkResult & { url: string })[]} results
 * @param {Map<string, string>} opened Host to the day when a browser opened it, as YYYY-MM-DD.
 * @param {string} today Date as YYYY-MM-DD.
 */
export function excuseSilence(results, opened, today) {
  const oldest = daysBefore(today, REVIEW_AFTER_DAYS);
  return results.map((result) => {
    const day = opened.get(new URL(result.url).host) ?? '';
    const isExcused = result.state === 'silent' && day >= oldest && day <= today;
    return isExcused
      ? { ...result, state: 'refused', detail: `no answer, but a browser opened the host on ${day}` }
      : result;
  });
}
