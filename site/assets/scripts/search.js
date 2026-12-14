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

/** @param {string} haystack Text that has already been normalized. */
export const matchesTerms = (haystack, terms) => terms.every((term) => haystack.includes(term));
