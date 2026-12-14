#!/usr/bin/env node
/**
 * Writes the Markdown lists in catalog/ and the generated blocks in README.md and docs/.
 *
 * Usage: npm run generate              writes the files
 *        npm run generate -- --check   fails when a file is out of date
 */
import { readdir, readFile, rm } from 'node:fs/promises';
import { loadCatalog, loadReports } from '../lib/catalog.js';
import { writeText } from '../lib/files.js';
import { fillGeneratedBlocks, renderIndexPage, renderSectionPage } from '../lib/markdown.js';
import { fromRoot } from '../lib/paths.js';

const checkOnly = process.argv.includes('--check');

const context = { ...(await loadCatalog()), ...(await loadReports()) };
const expected = new Map([['catalog/README.md', renderIndexPage(context)]]);

for (const section of Object.keys(context.taxonomy.sections)) {
  expected.set(`catalog/${section}.md`, renderSectionPage(section, context));
}

const guides = (await readdir(fromRoot('docs'))).filter((file) => file.endsWith('.md'));
for (const file of ['README.md', ...guides.map((guide) => `docs/${guide}`)]) {
  expected.set(file, fillGeneratedBlocks(await readFile(fromRoot(file), 'utf8'), context));
}

const changed = [];
for (const [file, text] of expected) {
  const current = await readFile(fromRoot(file), 'utf8').catch(() => null);
  if (current === text) continue;
  changed.push(file);
  if (!checkOnly) await writeText(fromRoot(file), text);
}

for (const file of await readdir(fromRoot('catalog'))) {
  if (expected.has(`catalog/${file}`)) continue;
  changed.push(`catalog/${file}`);
  if (!checkOnly) await rm(fromRoot('catalog', file));
}

if (changed.length === 0) {
  console.log(`${expected.size} generated files are up to date.`);
} else if (checkOnly) {
  console.error(`Out of date: ${changed.join(', ')}\nRun "npm run generate" and commit the result.`);
  process.exitCode = 1;
} else {
  console.log(`Updated ${changed.length} file(s): ${changed.join(', ')}`);
}
