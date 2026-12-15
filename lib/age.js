const ACTIVE = new Set(['operational', 'documented', 'pilot', 'development', 'planned']);

export const REVIEW_AFTER_DAYS = 180;

const DAY_MS = 24 * 60 * 60 * 1000;

/** The day that lies a number of days before another one. Both are dates as YYYY-MM-DD. */
export const daysBefore = (day, days) => new Date(Date.parse(day) - days * DAY_MS).toISOString().slice(0, 10);

/**
 * Active entries that nobody has compared with their sources for too long, with the oldest first.
 *
 * @param {import('./catalog.js').Entry[]} entries
 * @param {string} today Date as YYYY-MM-DD.
 */
export function entriesToReview(entries, today) {
  const oldest = daysBefore(today, REVIEW_AFTER_DAYS);
  return entries
    .filter((entry) => ACTIVE.has(entry.status) && entry.checked < oldest)
    .sort((a, b) => a.checked.localeCompare(b.checked) || a.id.localeCompare(b.id));
}
