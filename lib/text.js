const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

/** Formats YYYY, YYYY-MM and YYYY-MM-DD without changing the precision of the source. */
export function formatDate(date) {
  if (!date) return 'Not dated';
  const [year, month, day] = date.split('-');
  return [day && Number(day), month && MONTHS[Number(month) - 1], year].filter(Boolean).join(' ');
}

export const formatNumber = (value) => value.toLocaleString('en-GB');

/** "1 entry", "2 entries" */
export const plural = (count, one, many) => `${formatNumber(count)} ${count === 1 ? one : many}`;

export const sum = (values) => values.reduce((total, value) => total + value, 0);

/** Counts items by key and returns a Map in order of first appearance. */
export function countBy(items, key) {
  const counts = new Map();
  for (const item of items) counts.set(key(item), (counts.get(key(item)) ?? 0) + 1);
  return counts;
}

/** Heading anchor in the form that GitHub uses. */
export function slugify(text) {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .trim()
    .replace(/\s/g, '-');
}
