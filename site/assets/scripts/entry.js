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

/** True for a day, a month or a year that exists, such as "2026-12-14", "2026-12" and "2026". */
export function isRealDate(date) {
  const [year, month = 1, day = 1] = date.split('-').map(Number);
  const real = new Date(Date.UTC(year, month - 1, day));
  return real.getUTCMonth() === month - 1 && real.getUTCDate() === day;
}

/** Name of a host on the internet, as opposed to a number, "localhost" or a name in a local network. */
const PUBLIC_HOST = /[a-z0-9]\.(?!local$|internal$|localhost$)[a-z][a-z0-9-]*$/;

/** Parameters that open a door, such as "api_key", "access_token" and "X-Amz-Signature", but not "sort_key". */
const SECRET_PARAMETER =
  /(?:(?:api|access|secret|private|subscription)[-_]?key(?:id)?|token|passw(?:or)?d|secret|signature|credential)$|^(?:key|pwd|sig|auth)$/i;

/** Says why an address does not belong in a public catalog, or returns null. */
export function problemOfAddress(address) {
  if (!/^https?:/i.test(address) || !URL.canParse(address)) return 'is not a complete address';
  const { hostname, username, password, searchParams, hash } = new URL(address);
  if (username || password) return 'must not have a user name or a password';
  if (!PUBLIC_HOST.test(hostname)) return 'must lead to a public host';
  const parameters = [...searchParams, ...new URLSearchParams(hash.slice(1))];
  const hasSecret = parameters.some(([name, value]) => value && SECRET_PARAMETER.test(name));
  return hasSecret ? 'must not have a key or a signature' : null;
}

/** Type of the address of an MCP server. Lists and downloads look for this exact text. */
export const MCP = 'MCP';

const toType = (type) => (/^mcp( server)?$/i.test(type) ? MCP : type);

/** True when no full stop, question mark or exclamation mark is followed by a new sentence. */
export const isOneSentence = (text) => !/[.!?]\s+\p{Lu}/u.test(text);

/**
 * @param {Record<string, any>} answers Text fields, lists of rows for endpoints and sources, and the facts
 *   of an MCP server under "mcp".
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
    ...(answers.kind === 'mcp' ? { mcp: answers.mcp } : {}),
    endpoints: rows(answers.endpoints, 'type').map(({ type, url }) => ({ type: toType(type), url })),
    sources: rows(answers.sources, 'title'),
  };
}

export const toFile = (entry) => `${JSON.stringify(entry, null, 2)}\n`;
