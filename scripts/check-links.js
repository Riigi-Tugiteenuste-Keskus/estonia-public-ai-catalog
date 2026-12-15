#!/usr/bin/env node
/**
 * Checks that the links in entries, guides and root documents still answer.
 *
 * Usage: npm run check:links
 * Links that refuse automated requests are listed, but do not fail the check. A host that gives no answer
 * fails it, until a person has opened the host in a browser and written the day into data/link-checks.json.
 * Addresses of MCP servers have a check of their own, "npm run check:mcp", as they do not answer requests
 * for a page.
 */
import { REVIEW_AFTER_DAYS } from '../lib/age.js';
import { loadCatalog } from '../lib/catalog.js';
import { readJson } from '../lib/files.js';
import { checkLinks, collectLinks, excuseSilence, LINK_CHECKS, readDocuments } from '../lib/links.js';
import { table } from '../lib/markdown.js';
import { mcpAddress } from '../lib/mcp.js';
import { fromRoot } from '../lib/paths.js';
import { publishReport } from '../lib/report.js';
import { REPOSITORY_URL, SITE_URL } from '../lib/repository.js';
import { todayInEstonia } from '../site/assets/scripts/entry.js';

/** The site and the repository are tested separately, and may not be public yet. */
const OWN_ADDRESSES = [SITE_URL, REPOSITORY_URL];

const { entries } = await loadCatalog();
const links = collectLinks({ entries, documents: await readDocuments() });
const servers = new Set(entries.map(mcpAddress));
const urls = [...links.keys()].filter(
  (url) => !servers.has(url) && !OWN_ADDRESSES.some((own) => url.startsWith(own)),
);

const { opened_in_browser: opened } = await readJson(fromRoot(LINK_CHECKS));
const results = excuseSilence(await checkLinks(urls), new Map(Object.entries(opened)), todayInEstonia());

const rowsOf = (state) =>
  results
    .filter((result) => result.state === state)
    .map(({ url, detail }) => [url, detail, links.get(url).join(', ')])
    .sort();
const broken = rowsOf('broken');
const silent = rowsOf('silent');
const refused = rowsOf('refused');

const section = (title, note, rows) =>
  rows.length > 0 && `## ${title}\n\n${note}\n\n${table(['Address', 'Result', 'Used in'], rows)}`;

const report = [
  `${urls.length} links: ${rowsOf('ok').length} answer, ${refused.length} refuse automated requests, ${silent.length} gave no answer, ${broken.length} broken.`,
  section('Broken', 'Correct these addresses in the files that use them.', broken),
  section(
    'No answer',
    `Nothing answered at these addresses. The server may be gone, or it keeps out the network that this check runs in. Open each address in a browser. When it opens, write the host and the day into \`${LINK_CHECKS}\`, and its silence passes for ${REVIEW_AFTER_DAYS} days. When it does not, correct the address.`,
    silent,
  ),
  section(
    'Refused',
    'These addresses do not fail the check. They answered, but not to a script, or a person has opened their host in a browser.',
    refused,
  ),
]
  .filter(Boolean)
  .join('\n\n');

await publishReport('Links', report);
if (broken.length + silent.length > 0) process.exitCode = 1;
