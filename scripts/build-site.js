#!/usr/bin/env node
/**
 * Builds the website into _site.
 *
 * Usage: npm run build
 * SITE_URL overrides the public address, which otherwise comes from "homepage" in package.json.
 */
import { cp, readFile, rm } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { formatProblem } from '../lib/annotations.js';
import { loadCatalog, loadRegisters, loadReports } from '../lib/catalog.js';
import { toCatalogJson, toCsv, toItem, toLlmsTxt } from '../lib/exports.js';
import { readJson, writeJson, writeText } from '../lib/files.js';
import { fromRoot } from '../lib/paths.js';
import { toCatalogSchema } from '../lib/published-schema.js';
import { SITE_URL } from '../lib/repository.js';
import { createSchemaValidator, validateRepository } from '../lib/validate.js';
import { renderCatalog } from '../site/pages/catalog.js';
import { renderContribute } from '../site/pages/contribute.js';
import { renderEntry } from '../site/pages/entry.js';
import { GUIDES, readGuide, renderGuidePage, renderGuidesOverview } from '../site/pages/guides.js';
import { renderHome } from '../site/pages/home.js';
import { renderNotFound } from '../site/pages/not-found.js';
import { renderRegister, renderRegistersOverview } from '../site/pages/registers.js';
import { buildIndex, REGISTERS } from '../site/register-index.js';

export const OUTPUT = fromRoot('_site');

/** Data files that the site offers for download. They are copied by name, so that no other file is published. */
const DOWNLOADS = new Map([
  ['schema/entry.schema.json', 'schema/entry.schema.json'],
  ['data/registers/snapshot.json', 'registers/snapshot.json'],
  ...Object.values(REGISTERS).map(({ file }) => [`data/registers/${file}`, `registers/${file}`]),
]);

async function renderPages(context, guides, output) {
  const pages = new Map([
    ['', renderHome(context)],
    ['catalog/', renderCatalog(context)],
    ['registers/', renderRegistersOverview(context)],
    ['guides/', renderGuidesOverview(guides)],
    ['contribute/', renderContribute(context)],
  ]);
  for (const entry of context.entries) pages.set(`catalog/${entry.id}/`, renderEntry(entry, context));
  for (const guide of guides) pages.set(`guides/${guide.slug}/`, renderGuidePage(guide));
  for (const [name, register] of Object.entries(REGISTERS)) {
    const index = buildIndex(register, context.registers[name]);
    pages.set(`registers/${register.slug}/`, renderRegister(register, index));
    await writeText(output(`registers/${register.slug}/index.json`), JSON.stringify(index));
  }
  return pages;
}

const renderSitemap = (paths) => `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${[...paths].map((path) => `<url><loc>${SITE_URL}${path}</loc></url>`).join('\n')}
</urlset>
`;

/** Identifiers become folders, so nothing is written before the entries are known to be valid. */
async function assertValid() {
  const { problems } = await validateRepository();
  if (problems.length === 0) return;
  const list = problems.map((problem) => formatProblem(problem, false)).join('\n');
  throw new Error(`The site was not built, because of these problems:\n${list}`);
}

/** Programs rely on the published schema, so a file that breaks it stops the build. */
function assertFollows(schema, json) {
  const problems = createSchemaValidator(schema)(JSON.parse(JSON.stringify(json)));
  if (problems.length > 0)
    throw new Error(`catalog.json does not follow its schema:\n${problems.join('\n')}`);
}

/** @param {string} [folder] Folder for the site. Its previous content is deleted. */
export async function buildSite(folder = OUTPUT) {
  await assertValid();
  const output = (file) => `${folder}/${file}`;
  const [catalog, reports, registers, schema, map] = await Promise.all([
    loadCatalog(),
    loadReports(),
    loadRegisters(),
    readJson(fromRoot('schema', 'entry.schema.json')),
    readFile(fromRoot('site', 'images', 'estonia-map.svg'), 'utf8'),
  ]);
  const context = { ...catalog, reports, registers, schema, map };
  const catalogJson = toCatalogJson({ ...catalog, ...reports });
  const catalogSchema = toCatalogSchema(schema);
  assertFollows(catalogSchema, catalogJson);
  const guides = await Promise.all(
    GUIDES.map(async (slug) => readGuide(slug, await readFile(fromRoot('docs', `${slug}.md`), 'utf8'))),
  );

  // Retries help when a file sync service touches the folder at the same moment.
  await rm(folder, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  await Promise.all([
    cp(fromRoot('site', 'assets'), output('assets'), { recursive: true }),
    ...[...DOWNLOADS].map(([file, target]) => cp(fromRoot(file), output(target))),
  ]);
  await cp(fromRoot('.github', 'assets', 'social-preview.png'), output('assets/social-preview.png'));

  const pages = await renderPages(context, guides, output);
  for (const [path, document] of pages) await writeText(output(`${path}index.html`), document);
  await writeText(output('404.html'), renderNotFound());
  await writeText(output('sitemap.xml'), renderSitemap(pages.keys()));
  for (const entry of catalog.entries)
    await writeJson(output(`catalog/${entry.id}/entry.json`), toItem(entry));
  await writeJson(output('catalog.json'), catalogJson);
  await writeJson(output('schema/catalog.schema.json'), catalogSchema);
  await writeText(output('catalog.csv'), toCsv(catalog));
  await writeText(output('llms.txt'), toLlmsTxt(catalog, guides));
  return pages.size;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(`Built ${await buildSite()} pages in _site for ${SITE_URL}`);
}
