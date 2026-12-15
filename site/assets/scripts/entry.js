/** Turns the answers of the contribution form into a catalog entry. The validator and the tests use it too. */

const MAX_ID_LENGTH = 60;

/** "Bürokratt on id.ee" becomes "burokratt-on-id-ee". */
export function toId(name) {
  const words = name
    .toLowerCase()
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

/** Line breaks, and characters that nobody sees: a zero-width space, or a mark that turns the text around. */
export const HIDDEN_CHARACTER = /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u;

const clean = (text) => (text ?? '').replace(/\s+/g, ' ').split(HIDDEN_CHARACTER).join('').trim();
const orNull = (text) => clean(text) || null;

/** Characters that the URL parser of a browser leaves as they are, although the schema refuses them. */
const UNENCODED = /[[\]^|\\`{}]|%(?![0-9a-f]{2})/gi;
const encode = (text) => text.replace(UNENCODED, (character) => encodeURIComponent(character));

/** The start of an address up to the end of the host, the path with the query, and the fragment. */
const ADDRESS_PARTS = /^([^/?#]*\/\/[^/?#]*)([^#]*)(#?)(.*)$/;

/** The browsers of 2023 and before have no URL.canParse. */
function canParse(address) {
  try {
    return Boolean(new URL(address));
  } catch {
    return false;
  }
}

/** Addresses in the encoded form that the schema expects. Anything else is left for the checks to report. */
function toAddress(text) {
  const address = clean(text);
  if (!canParse(address)) return address;
  const { href } = new URL(address);
  const [, start, path, mark, fragment] = href.match(ADDRESS_PARTS) ?? [];
  return start ? `${start}${encode(path)}${mark}${encode(fragment).replaceAll('#', '%23')}` : href;
}

const withFullStop = (text) => text && `${text.replace(/[\s.!?]+$/, '')}.`;

/** Today as YYYY-MM-DD. The form and the checks use the date in Estonia, so that they agree after midnight. */
export const todayInEstonia = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Tallinn' });

/** True for a day, a month or a year that exists, such as "2026-12-14", "2026-12" and "2026". */
export function isRealDate(date) {
  const [year, month = 1, day = 1] = date.split('-').map(Number);
  const real = new Date(Date.UTC(year, month - 1, day));
  return real.getUTCMonth() === month - 1 && real.getUTCDate() === day;
}

/** Name of a host, as opposed to a number or a single word such as "localhost". */
const HOST_NAME = /[a-z0-9]\.[a-z][a-z0-9-]*$/;

/**
 * Endings of names that lead to this computer or into a local network. The last five are services that
 * give a name to any number, also to a private one.
 */
const LOCAL_NAME =
  /(?:^|\.)(?:local|localhost|localdomain|internal|intranet|private|corp|home|lan|test|invalid|example|onion|arpa|nip\.io|sslip\.io|xip\.io|localtest\.me|lvh\.me)$/;

/**
 * Parameters that open a door, such as "api_key", "access_token", "X-Amz-Signature" and "jsessionid",
 * but not "sort_key" or "keyword".
 */
const SECRET_PARAMETER =
  /(?:(?:api|app|auth|access|client|secret|private|subscription)[-_]?key(?:id)?|token|passw(?:or)?d|secret|signature|credential|sess(?:ion)?[-_]?id)$|^(?:key|pass|pwd|sig|sid|jwt|auth)$/i;

function decoded(text) {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}

/** Every "name=value" of an address. Some sites write them into the path, or put ";" between them. */
const parametersOf = ({ pathname, search, hash }) =>
  [pathname, search, hash]
    .flatMap((part) => part.split(/[/;&?#]/))
    .filter((piece) => piece.includes('='))
    .map((piece) => {
      const [name, ...value] = piece.split('=');
      return [decoded(name).replace(/\[.*$/, ''), value.join('=')];
    });

/** True for the name of a host on the internet, as opposed to a number, a single word or a local name. */
export const isPublicName = (hostname) => HOST_NAME.test(hostname) && !LOCAL_NAME.test(hostname);

/** Says why an address does not belong in a public catalog, or returns null. */
export function problemOfAddress(address) {
  // Without the slashes, a page with the same scheme reads the rest as a path of its own site.
  if (!/^https?:\/\//i.test(address) || !canParse(address)) return 'is not a complete address';
  const url = new URL(address);
  if (url.username || url.password) return 'must not have a user name or a password';
  if (!isPublicName(url.hostname)) return 'must lead to a public host';
  const hasSecret = parametersOf(url).some(([name, value]) => value && SECRET_PARAMETER.test(name));
  return hasSecret ? 'must not have a key or a signature' : null;
}

/** Type of the address of an MCP server. Lists and downloads look for this exact text. */
export const MCP = 'MCP';

const toType = (type) => (/^mcp( server)?$/i.test(type) ? MCP : type);

/** Says why the type of a technical address is not accepted, or returns null. */
export const problemOfType = (type) =>
  type !== MCP && /\bmcp\b/i.test(type) ? `write "${MCP}" for the address of an MCP server` : null;

/** True for the address of an MCP server that is not encrypted. A client sends there what a model reads. */
export const lacksEncryption = ({ type, url }) => type === MCP && !url.startsWith('https://');

/**
 * A full stop after these is no end of a sentence: single letters as in "e.g.", "U.S." or the initial of a
 * name, and a few short forms.
 */
const ABBREVIATION = /(?:\.\p{L}|(?:^|[^\p{L}\p{N}])(?:\p{Lu}|Dr|Mr|Mrs|Ms|St|vs|approx|incl))$/u;

/** True when no full stop, question mark or exclamation mark is followed by a new sentence. */
export const isOneSentence = (text) =>
  [...text.matchAll(/[.!?](?=\s+\p{Lu})/gu)].every(
    ({ 0: mark, index }) => mark === '.' && ABBREVIATION.test(text.slice(0, index)),
  );

/**
 * Says what is wrong with an answer of the form as it goes into the file, or returns an empty text.
 *
 * @param {{ required?: boolean, minLength?: number, maxLength?: number, name?: string, type?: string,
 *   dataset?: { field?: string } }} control The control of the answer, or its limits and names.
 * @param {string} text
 * @param {{ type?: string }} [row] The other answer of a technical address.
 */
export function problemOfAnswer({ required, minLength, maxLength, name, type, dataset }, text, row = {}) {
  if (!text) return required ? 'Fill in this field.' : '';
  if (text.length < minLength) return `Use at least ${minLength} characters.`;
  if (maxLength > 0 && text.length > maxLength) {
    return `Use up to ${maxLength} characters, counting the full stop.`;
  }
  if (name === 'date' && !isRealDate(text)) return 'Use a date that exists.';
  if (dataset?.field === 'type' && problemOfType(toType(text))) {
    return `Write "${MCP}" for the address of an MCP server.`;
  }
  if (type !== 'url') return '';
  const address = toAddress(text);
  if (lacksEncryption({ type: toType(row.type ?? ''), url: address })) {
    return 'The address of an MCP server starts with https://.';
  }
  const problem = problemOfAddress(address);
  return problem ? `This address ${problem}.` : '';
}

/** The rows of a repeated group as they go into the file, with the empty and the half-filled ones. */
const toRows = (list, field) =>
  (list ?? []).map((row) => ({
    [field]: field === 'type' ? toType(clean(row[field])) : clean(row[field]),
    url: toAddress(row.url),
  }));

/**
 * Says what is wrong with each row of a group among the rows before it, or gives an empty text: a row
 * that repeats another one, and a second address of an MCP server.
 *
 * @param {Record<string, string>[]} list Rows as the form holds them.
 * @param {'type' | 'title'} field The field of a row besides its address.
 * @returns {string[]}
 */
export function problemsOfRows(list, field) {
  const rows = toRows(list, field);
  return rows.map((row, position) => {
    if (!row[field] || !row.url) return '';
    const earlier = rows.slice(0, position);
    if (earlier.some((other) => other[field] === row[field] && other.url === row.url)) {
      return 'This row repeats another one.';
    }
    const isSecondServer = row.type === MCP && earlier.some((other) => other.type === MCP);
    return isSecondServer ? 'An entry has one address of an MCP server at most.' : '';
  });
}

/**
 * @param {Record<string, any>} answers Text fields, lists of rows for endpoints and sources, and the facts
 *   of an MCP server under "mcp".
 * @param {string} today Date as YYYY-MM-DD.
 */
export function toEntry(answers, today) {
  const name = clean(answers.name);
  const estonian = clean(answers.name_et);
  const rows = (list, field) => toRows(list, field).filter((row) => row[field] && row.url);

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
    endpoints: rows(answers.endpoints, 'type'),
    sources: rows(answers.sources, 'title'),
  };
}

export const toFile = (entry) => `${JSON.stringify(entry, null, 2)}\n`;
