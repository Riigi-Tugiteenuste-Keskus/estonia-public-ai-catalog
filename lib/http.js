import { setTimeout as sleep } from 'node:timers/promises';

export const USER_AGENT = 'catalog-tools/1.0';
const RETRYABLE_STATUS = new Set([408, 425, 429, 500, 502, 503, 504]);

/**
 * Fetches a URL and retries on timeouts, rate limits and server errors.
 *
 * @param {string | URL} url
 * @param {RequestInit & { attempts?: number, timeoutMs?: number }} [options]
 */
export async function fetchWithRetry(url, { attempts = 4, timeoutMs = 60_000, ...init } = {}) {
  let lastError;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      const response = await fetch(url, {
        ...init,
        headers: { 'user-agent': USER_AGENT, ...init.headers },
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (response.ok) return response;
      lastError = new Error(`HTTP ${response.status} for ${url}`);
      if (!RETRYABLE_STATUS.has(response.status)) break;
    } catch (error) {
      lastError = error;
    }
    if (attempt < attempts) await sleep(500 * 2 ** attempt);
  }
  throw lastError;
}
