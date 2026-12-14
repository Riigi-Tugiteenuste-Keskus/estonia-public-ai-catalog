import { setTimeout as sleep } from 'node:timers/promises';
import { fetchWithRetry } from '../http.js';

export const PORTAL_URL = 'https://andmed.eesti.ee';

/** Pause between requests, so that a full sync stays light on the portal. */
const PAUSE_MS = 150;

export async function fetchPortalJson(pathname, params = {}) {
  const url = new URL(pathname, PORTAL_URL);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, String(value));
  const response = await fetchWithRetry(url);
  return response.json();
}

/**
 * Reads every page of a portal list. Records are keyed by identifier, because a record
 * can move between pages when the portal changes during the run.
 *
 * @param {string} pathname
 * @param {{ params?: object, pageSize: number, idField: string, onPage?: (read: number, total: number) => void }} options
 */
export async function fetchAllPages(pathname, { params = {}, pageSize, idField, onPage }) {
  const records = new Map();
  for (let page = 1; ; page += 1) {
    const { data, metadata } = await fetchPortalJson(pathname, { ...params, limit: pageSize, page });
    for (const record of data) records.set(record[idField], record);
    onPage?.(records.size, metadata.total);
    if (data.length < pageSize || page * pageSize >= metadata.total) return [...records.values()];
    await sleep(PAUSE_MS);
  }
}

/** Downloads the DCAT-AP export, which holds the licences and formats of the distributions. */
export async function fetchExportXml() {
  const url = new URL('/oai', PORTAL_URL);
  url.searchParams.set('verb', 'ListRecords');
  url.searchParams.set('metadataPrefix', 'dcat_ap');
  const response = await fetchWithRetry(url, { timeoutMs: 180_000 });
  return response.text();
}
