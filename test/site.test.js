import assert from 'node:assert/strict';
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { loadCatalog } from '../lib/catalog.js';
import { SITE_URL } from '../lib/repository.js';
import { buildSite } from '../site/build.js';
import { MCP_TRAITS, searchText } from '../site/components.js';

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

const CHARACTERS = { '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&amp;': '&' };
const toText = (text) => text.replace(/&(?:lt|gt|quot|#39|amp);/g, (reference) => CHARACTERS[reference]);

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
    assert.doesNotMatch(page, /\sstyle="|\son\w+="|<style/i, address);
    for (const [, attributes] of page.matchAll(/<script\b([^>]*)>/gi)) {
      assert.match(attributes, / src="|type="application\/ld\+json"/, `${address} has an inline script`);
    }
    const [, policy] = page.match(/<meta http-equiv="Content-Security-Policy" content="([^"]*)">/) ?? [];
    assert.ok(
      policy?.includes('default-src &#39;none&#39;') && policy.includes('script-src &#39;self&#39;'),
      address,
    );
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

  const others = [...files].filter((file) => !file.endsWith('.html') && !isEntry(file));
  assert.deepEqual(others.sort(), [
    'assets/chevron.svg',
    'assets/external.svg',
    'assets/favicon.svg',
    'assets/fonts/OFL.txt',
    'assets/fonts/inter-latin-ext.woff2',
    'assets/fonts/inter-latin.woff2',
    'assets/scripts/catalog.js',
    'assets/scripts/entry-form.js',
    'assets/scripts/entry.js',
    'assets/scripts/filters.js',
    'assets/scripts/register-rows.js',
    'assets/scripts/register.js',
    'assets/scripts/search.js',
    'assets/scripts/site.js',
    'assets/social-preview.png',
    'assets/styles.css',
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

test('a copy button copies the code alone, without the hint of a link', () => {
  let blocks = 0;
  for (const [address, page] of pages) {
    const found = page.matchAll(
      /<div class="code" data-copy(?:="([^"]*)")?>[\s\S]*?<code[^>]*>([\s\S]*?)<\/code>/g,
    );
    for (const [, copy, code] of found) {
      blocks += 1;
      assert.doesNotMatch(copy ?? code, /<|opens in a new tab/, address);
    }
  }
  assert.ok(blocks > 100);
  const page = pages.get('catalog/data-portal-mcp/');
  assert.match(page, /<div class="code" data-copy="https:\/\/andmed\.eesti\.ee\/api\/mcp">/);
});

test('the cards of the catalog carry what its script filters, sorts and searches by', async () => {
  const { entries, taxonomy } = await loadCatalog();
  const cards = new Map(
    [...pages.get('catalog/').matchAll(/<li class="card"( data-entry="[^>]*)>/g)].map(([, tag]) => [
      attributes(tag, 'data-entry')[0],
      tag,
    ]),
  );
  assert.equal(cards.size, entries.length);
  for (const entry of entries) {
    const card = cards.get(entry.id);
    const value = (name) => toText(card.match(new RegExp(` data-${name}="([^"]*)"`))?.[1] ?? '');
    assert.equal(value('search'), searchText(entry, taxonomy), entry.id);
    assert.deepEqual(
      [value('type'), value('topic'), value('status'), value('scope'), value('date')],
      [entry.kind, entry.section, entry.status, entry.scope, entry.date ?? ''],
      entry.id,
    );
    assert.equal(Number(value('connections')), entry.used_by.length + entry.parts.length, entry.id);
    assert.equal(card.includes(' data-traits="'), entry.kind === 'mcp', entry.id);
  }
});

test('the catalog page asks every question about MCP servers, and the answers follow the facts', () => {
  const catalog = pages.get('catalog/');
  const [, questions] = catalog.match(
    /<fieldset class="chips" id="mcp-filters" disabled hidden>([\s\S]*?)<\/fieldset>/,
  );
  assert.deepEqual(attributes(questions, 'name'), Object.keys(MCP_TRAITS));
  assert.match(catalog, /<script type="module" blocking="render" src="[^"]*catalog\.js">/);

  const facts = {
    deployment: 'remote',
    authentication: 'required',
    operations: 'read-write',
    source_code: 'public',
    price: 'paid',
  };
  const traitsOf = (entry) => Object.keys(MCP_TRAITS).filter((name) => MCP_TRAITS[name].fits(entry));
  assert.deepEqual(traitsOf({ scope: 'community', mcp: facts }), []);
  assert.deepEqual(
    traitsOf({
      scope: 'state',
      mcp: {
        ...facts,
        deployment: 'both',
        authentication: 'optional',
        operations: 'read',
        source_code: 'open',
      },
    }),
    Object.keys(MCP_TRAITS),
  );
});

test('pages have the elements and the form fields that their scripts look for', async () => {
  const sources = new Map();
  const read = async (name) => {
    if (!sources.has(name))
      sources.set(name, await readFile(path.join(folder, 'assets', 'scripts', name), 'utf8'));
    return sources.get(name);
  };
  const withImports = async (name, seen = new Set()) => {
    if (seen.has(name)) return '';
    seen.add(name);
    const source = await read(name);
    const imported = [...source.matchAll(/from '\.\/([\w-]+\.js)'/g)].map(([, file]) => file);
    return source + (await Promise.all(imported.map((file) => withImports(file, seen)))).join('');
  };
  let checked = 0;
  for (const [address, page] of pages) {
    const ids = new Set(attributes(page, 'id'));
    const names = new Set(attributes(page, 'name'));
    for (const script of attributes(page, 'src').filter((src) => src.includes('assets/scripts/'))) {
      const source = await withImports(script.split('/').at(-1));
      for (const [, id] of source.matchAll(/document\.querySelector\('#([\w-]+)'\)/g)) {
        checked += 1;
        assert.ok(ids.has(id), `${address || 'home'} has no element "${id}" for ${script}`);
      }
      for (const [, name] of source.matchAll(/form\.elements\.(\w+)/g)) {
        assert.ok(names.has(name), `${address} has no field "${name}" for ${script}`);
      }
    }
  }
  assert.ok(checked > 20);
});

test('the form has the limits of the schema', () => {
  const form = pages.get('contribute/');
  for (const [field, limit] of [
    ['description', 'maxlength="180"'],
    ['name', 'minlength="2"'],
    ['license', 'minlength="2"'],
    ['evidence', 'minlength='],
  ]) {
    const [control] = form.match(new RegExp(`<(?:input|textarea) class="input" id="${field}"[^>]*>`));
    assert.ok(control.includes(limit), `${field}: ${control}`);
  }
});

test('every entry is also described in plain words', () => {
  for (const [address, page] of pages) {
    if (!/^catalog\/./.test(address)) continue;
    const [, text] = page.match(/<h2 id="summary">In plain words<\/h2>\s*<p>([^<]+)<\/p>/);
    assert.equal(text.match(/\.(?:\s|$)/g).length >= 3, true, address);
  }
});
