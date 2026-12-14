/** Turns the answers of the contribution form into a catalog entry. Also used by the tests. */

const MAX_ID_LENGTH = 60;

const LETTERS = { õ: 'o', ä: 'a', ö: 'o', ü: 'u', š: 's', ž: 'z' };

/** "Bürokratt on id.ee" becomes "burokratt-on-id-ee". */
export function toId(name) {
  const words = name
    .toLowerCase()
    .replace(/[õäöüšž]/g, (letter) => LETTERS[letter])
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
  let id = '';
  for (const word of words) {
    const next = id ? `${id}-${word}` : word;
    if (next.length > MAX_ID_LENGTH) break;
    id = next;
  }
  return id || words.join('').slice(0, MAX_ID_LENGTH);
}

const clean = (text) => (text ?? '').replace(/\s+/g, ' ').trim();
const orNull = (text) => clean(text) || null;
const withFullStop = (text) => (text && !/[.!?]$/.test(text) ? `${text}.` : text);

/**
 * @param {Record<string, any>} answers Text fields, and lists of rows for endpoints and sources.
 * @param {string} today Date as YYYY-MM-DD.
 */
export function toEntry(answers, today) {
  const name = clean(answers.name);
  const estonian = clean(answers.name_et);
  const rows = (list, field) =>
    (list ?? [])
      .map((row) => ({ [field]: clean(row[field]), url: clean(row.url) }))
      .filter((row) => row[field] && row.url);

  return {
    $schema: '../../../schema/entry.schema.json',
    id: clean(answers.id) || toId(name),
    name,
    ...(estonian && estonian !== name ? { name_et: estonian } : {}),
    org: clean(answers.org),
    kind: answers.kind,
    scope: answers.scope,
    status: answers.status,
    date: orNull(answers.date),
    checked: today,
    url: clean(answers.url),
    description: withFullStop(clean(answers.description)),
    evidence: withFullStop(clean(answers.evidence)),
    access: withFullStop(orNull(answers.access)),
    license: orNull(answers.license),
    formats: [...new Set(clean(answers.formats).split(',').map(clean).filter(Boolean))],
    endpoints: rows(answers.endpoints, 'type'),
    sources: rows(answers.sources, 'title'),
  };
}

/** Text of the entry file. */
export const toFile = (entry) => `${JSON.stringify(entry, null, 2)}\n`;
