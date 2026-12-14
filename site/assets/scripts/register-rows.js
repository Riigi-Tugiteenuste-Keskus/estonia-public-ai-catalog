/** What the build and the browser share to draw the rows of a register. */

/** Number of records drawn at a time. */
export const BATCH = 50;

/** End of the text of every link to another site. It is hidden, but read aloud. */
export const NEW_TAB_HINT = ' (opens in a new tab)';

/**
 * Splits the text of a link before its last word. The word stays on one line with the icon of external links.
 * Of a very long word, only the end does.
 *
 * @param {string} text Plain text, or HTML of which no tag and no character reference is cut.
 * @returns {[string, string]}
 */
export function splitLastWord(text) {
  const [end] = text.match(/(?:&[a-z0-9#]+;|[^\s<>]){0,16}$/i);
  return [text.slice(0, text.length - end.length), end];
}

/** Position of each field in a row. From FACETS on, there is one list of value positions per facet. */
export const TITLE = 0;
export const ALTERNATIVE = 1;
export const LINK = 2;
export const IDENTIFIER = 3;
export const TEXT = 4;
/** Language of the title when it is not English, otherwise empty. */
export const LANGUAGE = 5;
export const FACETS = 6;
