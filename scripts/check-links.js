#!/usr/bin/env node
/**
 * Checks that the links in entries, guides and root documents still answer.
 *
 * Usage: npm run check:links
 * Links that refuse automated requests are listed, but do not fail the check.
 */
import { appendFile, readdir, readFile } from 'node:fs/promises';
import { loadCatalog } from '../lib/catalog.js';
import { checkLinks, collectLinks } from '../lib/links.js';
import { table } from '../lib/markdown.js';
import { fromRoot } from '../lib/paths.js';
import { REPOSITORY_URL, SITE_URL } from '../lib/repository.js';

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

const results = await checkLinks(urls);

const rowsOf = (state) =>
  results
    .filter((result) => result.state === state)
    .map(({ url, detail }) => [url, detail, links.get(url).join(', ')])
    .sort();
const broken = rowsOf('broken');
const refused = rowsOf('refused');

const section = (title, rows) =>
  rows.length > 0 && `## ${title}\n\n${table(['Address', 'Result', 'Used in'], rows)}`;

const report = [
  `${urls.length} links: ${rowsOf('ok').length} answer, ${refused.length} refuse automated requests, ${broken.length} are broken.`,
  section('Broken', broken),
  section('Refused', refused),
]
  .filter(Boolean)
  .join('\n\n');

console.log(report);
if (process.env.GITHUB_STEP_SUMMARY)
  await appendFile(process.env.GITHUB_STEP_SUMMARY, `# Links\n\n${report}\n`);
if (broken.length > 0) process.exitCode = 1;
