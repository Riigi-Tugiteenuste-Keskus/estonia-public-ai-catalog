#!/usr/bin/env node
/**
 * Builds the website into _site.
 *
 * Usage: npm run build
 * SITE_URL overrides the public address, which otherwise comes from "homepage" in package.json.
 */
import { cp, readFile, rm } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { loadCatalog, loadRegisters, loadReports } from '../lib/catalog.js';
import { toCatalogJson, toCsv, toLlmsTxt } from '../lib/exports.js';
import { writeText } from '../lib/files.js';
import { fromRoot } from '../lib/paths.js';
import { SITE_URL } from '../lib/repository.js';
import { renderCatalog } from '../site/pages/catalog.js';
import { renderContribute } from '../site/pages/contribute.js';
import { renderEntry } from '../site/pages/entry.js';
import { GUIDES, readGuide, renderGuidePage, renderGuidesOverview } from '../site/pages/guides.js';
import { renderHome } from '../site/pages/home.js';
import { renderNotFound } from '../site/pages/not-found.js';
import { renderRegister, renderRegistersOverview } from '../site/pages/registers.js';
import { buildIndex, REGISTERS } from '../site/register-index.js';

export const OUTPUT = fromRoot('_site');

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

/** @param {string} [folder] Folder for the site. Its previous content is deleted. */
export async function buildSite(folder = OUTPUT) {
  const output = (file) => `${folder}/${file}`;
  const [catalog, reports, registers, map] = await Promise.all([
    loadCatalog(),
    loadReports(),
    loadRegisters(),
    readFile(fromRoot('site', 'images', 'estonia-map.svg'), 'utf8'),
  ]);
  const context = { ...catalog, reports, registers, map };
  const guides = await Promise.all(
    GUIDES.map(async (slug) => readGuide(slug, await readFile(fromRoot('docs', `${slug}.md`), 'utf8'))),
  );

  // Retries help when a file sync service touches the folder at the same moment.
  await rm(folder, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  await Promise.all([
    cp(fromRoot('site', 'assets'), output('assets'), { recursive: true }),
    cp(fromRoot('schema'), output('schema'), { recursive: true }),
    cp(fromRoot('data', 'registers'), output('registers'), {
      recursive: true,
      filter: (file) => !file.endsWith('.md'),
    }),
  ]);
  await cp(fromRoot('.github', 'assets', 'social-preview.png'), output('assets/social-preview.png'));

  const pages = await renderPages(context, guides, output);
  for (const [path, document] of pages) await writeText(output(`${path}index.html`), document);
  await writeText(output('404.html'), renderNotFound());
  await writeText(output('sitemap.xml'), renderSitemap(pages.keys()));
  await writeText(
    output('catalog.json'),
    `${JSON.stringify(toCatalogJson({ ...catalog, ...reports }), null, 2)}\n`,
  );
  await writeText(output('catalog.csv'), toCsv(catalog));
  await writeText(output('llms.txt'), toLlmsTxt(catalog, guides));
  return pages.size;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(`Built ${await buildSite()} pages in _site for ${SITE_URL}`);
}
