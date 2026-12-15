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
        /<(?:script|img|iframe|link rel="(?:stylesheet|icon)")[^>]*(?:src|href)="((?:[a-z]+:|\/\/)[^"]+)"/g,
      ),
    ];
    assert.deepEqual(
      loaded.map(([, url]) => url),
      [],
      address,
    );
    assert.doesNotMatch(page, /\sstyle="|\son\w+="|<style|<script>/, address);
    assert.match(page, /<meta name="referrer" content="no-referrer">/, address);
  }
});

test('the site has its pages and downloads, and no other files', async () => {
  const sitemap = await readFile(path.join(folder, 'sitemap.xml'), 'utf8');
  const addresses = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, url]) =>
    url.slice(SITE_URL.length),
  );
  assert.deepEqual([...pages.keys()].sort(), [...addresses, '404.html'].sort());

  const isEntry = (file) => /^catalog\/[^/]+\/entry\.json$/.test(file);
  const entries = addresses.filter((address) => /^catalog\/./.test(address));
  assert.deepEqual([...files].filter(isEntry).sort(), entries.map((page) => `${page}entry.json`).sort());

  const others = [...files].filter(
    (file) => !file.endsWith('.html') && !file.startsWith('assets/') && !isEntry(file),
  );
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
    'schema/catalog.schema.json',
    'schema/entry.schema.json',
    'sitemap.xml',
  ]);
});

test('links to other sites open in a new tab and say so, and links within the site do not', () => {
  for (const [address, page] of pages) {
    for (const [link, tag, text] of page.matchAll(/(<a [^>]*>)([\s\S]*?)<\/a>/g)) {
      const isExternal = !new URL(attributes(tag, 'href')[0], new URL(address, base)).href.startsWith(
        SITE_URL,
      );
      assert.equal(tag.includes(' target="_blank" rel="noopener"'), isExternal, `${address}: ${link}`);
      assert.equal(text.includes('(opens in a new tab)'), isExternal, `${address}: ${link}`);
    }
  }
});

test('every page says where it is in the site and links to the list of terms', () => {
  for (const [address, page] of pages) {
    const [, trail] = page.match(/<ol class="trail"[^>]*>([\s\S]*?)<\/ol>/);
    const isFirstLevel = address === '404.html' || address.split('/').length <= 2;
    assert.equal(trail.includes('aria-current="page"'), isFirstLevel, address);
    assert.equal(trail.includes('<a href='), !isFirstLevel, address);
    assert.match(page, /<a href="[^"]*guides\/glossary\/">Terms and abbreviations<\/a>/, address);
  }
});

test('every entry is linked from the page of another one', () => {
  const linked = new Set();
  const entries = [...pages.keys()].filter((address) => /^catalog\/./.test(address));
  for (const address of entries) {
    for (const link of attributes(pages.get(address), 'href')) {
      const target = new URL(link, new URL(address, base)).href.slice(SITE_URL.length);
      if (target !== address) linked.add(target);
    }
  }
  assert.deepEqual(
    entries.filter((address) => !linked.has(address)),
    [],
  );
});

test('every entry is also described in plain words', () => {
  for (const [address, page] of pages) {
    if (!/^catalog\/./.test(address)) continue;
    const [, text] = page.match(/<h2 id="summary">In plain words<\/h2>\s*<p>([^<]+)<\/p>/);
    assert.equal(text.match(/\.(?:\s|$)/g).length >= 3, true, address);
  }
});
