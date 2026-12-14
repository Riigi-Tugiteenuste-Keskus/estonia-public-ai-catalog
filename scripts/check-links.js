#!/usr/bin/env node
/**
 * Checks that the links in entries, guides and root documents still answer.
 *
 * Usage: npm run check:links
 * Links that refuse automated requests are listed, but do not fail the check.
 */
import { appendFile, readdir, readFile } from 'node:fs/promises';
import { loadCatalog } from '../lib/catalog.js';
import { checkLink, collectLinks, forEachByHost } from '../lib/links.js';
import { table } from '../lib/markdown.js';
import { fromRoot } from '../lib/paths.js';
import { REPOSITORY_URL, SITE_URL } from '../lib/repository.js';

const HOSTS_AT_ONCE = 16;

/** The site and the repository are tested separately, and may not be public yet. */
const OWN_ADDRESSES = [SITE_URL, REPOSITORY_URL];

const guides = (await readdir(fromRoot('docs'))).map((file) => `docs/${file}`);
const root = (await readdir(fromRoot())).filter((file) => file.endsWith('.md'));
const documents = await Promise.all(
  [...root, ...guides].map(async (file) => ({ file, text: await readFile(fromRoot(file), 'utf8') })),
);

const { entries } = await loadCatalog();
const links = collectLinks({ entries, documents });
const urls = [...links.keys()].filter((url) => !OWN_ADDRESSES.some((own) => url.startsWith(own)));

const results = { ok: [], refused: [], broken: [] };
await forEachByHost(urls, HOSTS_AT_ONCE, async (url) => {
  const { state, detail } = await checkLink(url);
  results[state].push([url, detail, links.get(url).join(', ')]);
});

const report = [
  `${urls.length} links: ${results.ok.length} answer, ${results.refused.length} refuse automated requests, ${results.broken.length} are broken.`,
  results.broken.length > 0 &&
    `## Broken\n\n${table(['Address', 'Result', 'Used in'], results.broken.sort())}`,
  results.refused.length > 0 &&
    `## Refused\n\n${table(['Address', 'Result', 'Used in'], results.refused.sort())}`,
]
  .filter(Boolean)
  .join('\n\n');

console.log(report);
if (process.env.GITHUB_STEP_SUMMARY)
  await appendFile(process.env.GITHUB_STEP_SUMMARY, `# Links\n\n${report}\n`);
if (results.broken.length > 0) process.exitCode = 1;
