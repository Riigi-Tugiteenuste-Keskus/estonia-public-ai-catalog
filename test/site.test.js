import assert from 'node:assert/strict';
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { SITE_URL } from '../lib/repository.js';
import { buildSite } from '../scripts/build-site.js';

const base = new URL(SITE_URL);
let folder;

/** Every file of the site, and the text of the pages, by address under the site root. */
const files = new Set();
const pages = new Map();

before(async () => {
  folder = await mkdtemp(path.join(os.tmpdir(), 'catalog-site-'));
  await buildSite(folder);
  for (const entry of await readdir(folder, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const file = path.relative(folder, path.join(entry.parentPath, entry.name)).split(path.sep).join('/');
    files.add(file);
    if (file.endsWith('.html'))
      pages.set(file.replace(/index\.html$/, ''), await readFile(path.join(folder, file), 'utf8'));
  }
});

after(() => rm(folder, { recursive: true, force: true }));

const attributes = (page, name) =>
  [...page.matchAll(new RegExp(`\\s${name}="([^"]*)"`, 'g'))].map(([, value]) =>
    value.replaceAll('&amp;', '&'),
  );

test('internal links lead to existing pages and anchors', () => {
  const broken = [];
  for (const [address, page] of pages) {
    for (const link of [
      ...attributes(page, 'href'),
      ...attributes(page, 'src'),
      ...attributes(page, 'action'),
    ]) {
      const url = new URL(link, new URL(address, base));
      if (url.origin !== base.origin) continue;
      const target = decodeURIComponent(url.pathname.slice(base.pathname.length));
      const found = url.pathname.startsWith(base.pathname) && (pages.has(target) || files.has(target));
      const anchor = decodeURIComponent(url.hash.slice(1));
      if (!found) broken.push(`${address || 'home'}: ${link}`);
      else if (anchor && !attributes(pages.get(target), 'id').includes(anchor))
        broken.push(`${address}: ${link}`);
    }
  }
  assert.deepEqual(broken, []);
});

test('links with filters name existing topics, types and stages', () => {
  const catalog = pages.get('catalog/');
  const options = new Set(attributes(catalog, 'value'));
  const unknown = [...pages.values()]
    .flatMap((page) => attributes(page, 'href'))
    .filter((link) => link.includes('catalog/?'))
    .flatMap((link) => [...new URL(link, base).searchParams].filter(([name]) => name !== 'q'))
    .filter(([, value]) => !options.has(value));
  assert.deepEqual(unknown, []);
});

test('every page has a unique title, a description and one main heading', () => {
  const titles = new Map();
  for (const [address, page] of pages) {
    const title = page.match(/<title>([^<]+)<\/title>/)?.[1];
    assert.ok(title, `${address} has no title`);
    assert.ok(!titles.has(title), `${address} repeats the title of ${titles.get(title)}`);
    titles.set(title, address);
    assert.match(page, /<meta name="description" content="[^"]{20,}"/, `${address} has no description`);
    assert.equal(page.match(/<h1[ >]/g)?.length, 1, `${address} needs one h1`);
  }
});

test('identifiers are unique within a page', () => {
  for (const [address, page] of pages) {
    const ids = attributes(page, 'id');
    assert.equal(new Set(ids).size, ids.length, `${address} repeats an id`);
  }
});

test('pages load nothing from other hosts and have no inline code', () => {
  for (const [address, page] of pages) {
    const loaded = [
      ...page.matchAll(
        /<(?:script|img|iframe|link rel="(?:stylesheet|icon)")[^>]*(?:src|href)="(https?:[^"]+)"/g,
      ),
    ];
    assert.deepEqual(
      loaded.map(([, url]) => url),
      [],
      address,
    );
    assert.doesNotMatch(page, /\sstyle="|\son\w+="|<style|<script>/, address);
  }
});

test('the site has its pages and downloads, and no other files', async () => {
  const sitemap = await readFile(path.join(folder, 'sitemap.xml'), 'utf8');
  const addresses = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, url]) =>
    url.slice(SITE_URL.length),
  );
  assert.deepEqual([...pages.keys()].sort(), [...addresses, '404.html'].sort());

  const others = [...files].filter((file) => !file.endsWith('.html') && !file.startsWith('assets/'));
  assert.deepEqual(others.sort(), [
    'catalog.csv',
    'catalog.json',
    'llms.txt',
    'registers/ai-use-cases.json',
    'registers/ai-use-cases/index.json',
    'registers/data-services.json',
    'registers/data-services/index.json',
    'registers/datasets.jsonl',
    'registers/datasets/index.json',
    'registers/information-holders.json',
    'registers/information-holders/index.json',
    'registers/snapshot.json',
    'registers/usage-stories.json',
    'registers/usage-stories/index.json',
    'schema/entry.schema.json',
    'sitemap.xml',
  ]);
});

test('links to other sites open in a new tab, and links within the site do not', () => {
  for (const [address, page] of pages) {
    for (const [tag] of page.matchAll(/<a [^>]*>/g)) {
      const { origin } = new URL(attributes(tag, 'href')[0], base);
      const opensNewTab = tag.includes(' target="_blank" rel="noopener"');
      assert.equal(opensNewTab, origin !== base.origin, `${address}: ${tag}`);
    }
  }
});
