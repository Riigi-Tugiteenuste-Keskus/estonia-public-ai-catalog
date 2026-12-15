/** Text matching shared by the catalog, the registers and the tests. */

/** Lowercase text without diacritics, so that "burokratt" finds "Bürokratt". */
export function normalize(text) {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
}

/** Splits a query into words that must all be present. */
export const toTerms = (query) => normalize(query).split(/\s+/).filter(Boolean);

const LETTER_OR_DIGIT = /[\p{L}\p{N}]/u;

/**
 * True when one of the words in a text begins with the term, or is the term when a whole word is asked
 * for. Both are normalized. A term that begins with another character, such as ".ee", has no word to
 * begin and counts anywhere.
 */
export function startsWord(text, term, { whole = false } = {}) {
  if (!LETTER_OR_DIGIT.test(term.charAt(0))) return text.includes(term);
  for (let at = text.indexOf(term); at >= 0; at = text.indexOf(term, at + 1)) {
    const begins = at === 0 || !LETTER_OR_DIGIT.test(text[at - 1]);
    const ends = !whole || !LETTER_OR_DIGIT.test(text.charAt(at + term.length));
    if (begins && ends) return true;
  }
  return false;
}

/** Terms up to this length have to begin a word. Otherwise "RIA" would find "material". */
const SHORT = 3;

/** @param {string} haystack Text that has already been normalized. */
export const matchesTerms = (haystack, terms) =>
  terms.every((term) => (term.length <= SHORT ? startsWord(haystack, term) : haystack.includes(term)));

/** True when every term begins a word of the text. */
export const beginsWords = (haystack, terms) => terms.every((term) => startsWord(haystack, term));

/**
 * The test of the catalog search for one query. Terms have to begin words. Parts of words count only
 * when no text fits otherwise, as "EHIS" would else also find "tehisintellekt".
 *
 * @param {string[]} texts Normalized texts of everything that can be found.
 * @param {string[]} terms
 * @returns {(text: string) => boolean}
 */
export function matcherOf(texts, terms) {
  const fits = texts.some((text) => beginsWords(text, terms)) ? beginsWords : matchesTerms;
  return (text) => fits(text, terms);
}

/** Shortest start of an identifier that finds a record. Shorter pieces are in many identifiers by chance. */
const IDENTIFIER_START = 8;

/** True when every term is in the text of a record, or begins its identifier. Both are normalized. */
export const matchesRecord = ({ text, id }, terms) =>
  terms.every(
    (term) => matchesTerms(text, [term]) || (term.length >= IDENTIFIER_START && id.startsWith(term)),
  );

/**
 * Sorts entries by how well they answer a search. The order is: the exact name, whole words of the name,
 * starts of its words, words of the name or the organisation, and anything else. Among equals, public
 * bodies come first, and then the entries that most others are connected to.
 *
 * @typedef {object} Match
 * @property {string} id
 * @property {string} name Normalized, like the texts below.
 * @property {string} names The name in both languages, and other words that mean the same.
 * @property {string} org
 * @property {boolean} isOfficial
 * @property {number} connections
 *
 * @param {string[]} terms
 * @returns {(a: Match, b: Match) => number}
 */
export function byRelevance(terms) {
  const query = terms.join(' ');
  const levelOf = ({ id, name, names, org }) => {
    if (name === query || id === query) return 0;
    if (terms.every((term) => startsWord(names, term, { whole: true }))) return 1;
    if (beginsWords(names, terms)) return 2;
    return beginsWords(`${names} ${org}`, terms) ? 3 : 4;
  };
  return (a, b) => levelOf(a) - levelOf(b) || b.isOfficial - a.isOfficial || b.connections - a.connections;
}
