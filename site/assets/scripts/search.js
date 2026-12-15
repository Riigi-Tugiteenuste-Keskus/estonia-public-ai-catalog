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

/** True when one of the words in a text begins with the term. Both are normalized. */
export function startsWord(text, term) {
  for (let at = text.indexOf(term); at >= 0; at = text.indexOf(term, at + 1)) {
    if (at === 0 || !LETTER_OR_DIGIT.test(text[at - 1])) return true;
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
 * Sorts entries by how well they answer a search. The order is: the exact name, words of the name, words
 * of the name or the organisation, and anything else. Among equals, public bodies come first, and then
 * the entries that most others are connected to.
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
    if (beginsWords(names, terms)) return 1;
    return beginsWords(`${names} ${org}`, terms) ? 2 : 3;
  };
  return (a, b) => levelOf(a) - levelOf(b) || b.isOfficial - a.isOfficial || b.connections - a.connections;
}
