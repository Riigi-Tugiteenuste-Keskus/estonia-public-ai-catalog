/** Turns the answers of the contribution form into a catalog entry. The validator and the tests use it too. */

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

/** Addresses in the encoded form that the schema expects. Anything else is left for the checks to report. */
const toAddress = (text) => (URL.canParse(clean(text)) ? new URL(clean(text)).href : clean(text));

const withFullStop = (text) => text && `${text.replace(/[\s.!?]+$/, '')}.`;

/** Today as YYYY-MM-DD. The form and the checks use the date in Estonia, so that they agree after midnight. */
export const todayInEstonia = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Tallinn' });

/** Type of the address of an MCP server. Lists and downloads look for this exact text. */
export const MCP = 'MCP';

const toType = (type) => (/^mcp( server)?$/i.test(type) ? MCP : type);

/** True when no full stop, question mark or exclamation mark is followed by a new sentence. */
export const isOneSentence = (text) => !/[.!?]\s+\p{Lu}/u.test(text);

/**
 * @param {Record<string, any>} answers Text fields, and lists of rows for endpoints and sources.
 * @param {string} today Date as YYYY-MM-DD.
 */
export function toEntry(answers, today) {
  const name = clean(answers.name);
  const estonian = clean(answers.name_et);
  const rows = (list, field) =>
    (list ?? [])
      .map((row) => ({ [field]: clean(row[field]), url: toAddress(row.url) }))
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
    url: toAddress(answers.url),
    description: withFullStop(clean(answers.description)),
    evidence: withFullStop(clean(answers.evidence)),
    access: withFullStop(orNull(answers.access)),
    license: orNull(answers.license),
    formats: [...new Set(clean(answers.formats).split(',').map(clean).filter(Boolean))],
    endpoints: rows(answers.endpoints, 'type').map(({ type, url }) => ({ type: toType(type), url })),
    sources: rows(answers.sources, 'title'),
  };
}

/** Text of the entry file. */
export const toFile = (entry) => `${JSON.stringify(entry, null, 2)}\n`;
