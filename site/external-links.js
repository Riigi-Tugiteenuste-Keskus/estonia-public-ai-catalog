import { SITE_URL } from '../lib/repository.js';

const LINK = /<a (?=[^>]*\bhref="(https?:[^"]*)")/g;

/**
 * Opens links to other sites in a new tab. The style sheet adds the icon and the spoken hint.
 *
 * This runs on finished pages, so that links from every template and guide are covered.
 */
export const openExternalLinksInNewTab = (document) =>
  document.replace(LINK, (tag, url) =>
    url.startsWith(SITE_URL) ? tag : `${tag}target="_blank" rel="noopener" `,
  );
