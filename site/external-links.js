import { SITE_URL } from '../lib/repository.js';
import { NEW_TAB_HINT, splitLastWord } from './assets/scripts/register-rows.js';

const LINK = /<a ([^>]*\bhref="(https?:[^"]*)"[^>]*)>([\s\S]*?)<\/a>/g;

/**
 * Opens links to other sites in a new tab, and says so in the text of the link and with an icon.
 *
 * This runs on finished pages, so that links from every template and guide are covered.
 */
export const openExternalLinksInNewTab = (document) =>
  document.replace(LINK, (link, attributes, url, text) => {
    if (url.startsWith(SITE_URL)) return link;
    const [start, end] = splitLastWord(text);
    const content = `${start}<span class="external">${end}</span><span class="visually-hidden">${NEW_TAB_HINT}</span>`;
    return `<a target="_blank" rel="noopener" ${attributes}>${content}</a>`;
  });
