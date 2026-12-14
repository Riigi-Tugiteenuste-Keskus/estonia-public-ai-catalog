import { setTimeout as sleep } from 'node:timers/promises';
import { fetchWithRetry } from '../http.js';

export const PORTAL_URL = 'https://andmed.eesti.ee';

/** Pause between requests, so that a full sync stays light on the portal. */
const PAUSE_MS = 150;

/** The portal can change during a run. A record that moved to an earlier page is found in the second pass. */
const PASSES = 2;

export async function fetchPortalJson(pathname, params = {}) {
  const url = new URL(pathname, PORTAL_URL);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, String(value));
  const response = await fetchWithRetry(url);
  return response.json();
}

/**
 * Reads every page of a portal list. Records are keyed by identifier, because a record can be on two
 * pages when the portal changes during the run. An incomplete list is an error.
 *
 * @param {string} pathname
 * @param {object} options
 * @param {object} [options.params]
 * @param {number} options.pageSize
 * @param {string} options.idField
 * @param {(read: number, total: number) => void} [options.onPage]
 * @param {number} [options.pauseMs]
 */
export async function fetchAllPages(
  pathname,
  { params = {}, pageSize, idField, onPage, pauseMs = PAUSE_MS },
) {
  const records = new Map();
  let total = Number.POSITIVE_INFINITY;
  const isComplete = () => records.size >= total;

  for (let pass = 1; pass <= PASSES && !isComplete(); pass += 1) {
    for (let page = 1; (page - 1) * pageSize < total; page += 1) {
      const { data, metadata } = await fetchPortalJson(pathname, { ...params, limit: pageSize, page });
      for (const record of data) records.set(record[idField], record);
      total = metadata.total;
      onPage?.(records.size, total);
      if (data.length === 0) break;
      await sleep(pauseMs);
    }
  }
  if (!isComplete()) throw new Error(`${pathname}: only ${records.size} of ${total} records were read.`);
  return [...records.values()];
}

/** Downloads the DCAT-AP export, which holds the licences and formats of the distributions. */
export async function fetchExportXml() {
  const url = new URL('/oai', PORTAL_URL);
  url.searchParams.set('verb', 'ListRecords');
  url.searchParams.set('metadataPrefix', 'dcat_ap');
  const response = await fetchWithRetry(url, { timeoutMs: 180_000 });
  return response.text();
}
