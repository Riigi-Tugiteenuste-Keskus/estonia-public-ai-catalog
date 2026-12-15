import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatProblem } from '../lib/annotations.js';
import { loadCatalog, loadReports } from '../lib/catalog.js';
import { toCatalogJson, toCsv, toLlmsTxt } from '../lib/exports.js';
import { readJson, toJson } from '../lib/files.js';
import {
  fillGeneratedBlocks,
  generatedPartOf,
  link,
  plain,
  renderIndexPage,
  renderSectionPage,
  table,
} from '../lib/markdown.js';
import { fromRoot } from '../lib/paths.js';
import { toCatalogSchema } from '../lib/published-schema.js';
import { formatDate, slugify, sum } from '../lib/text.js';
import { createSchemaValidator } from '../lib/validate.js';
import { openExternalLinksInNewTab } from '../site/external-links.js';
import { html } from '../site/html.js';
import { renderGuide } from '../site/markdown.js';

const catalog = await loadCatalog();
const context = { ...catalog, ...(await loadReports()) };

test('generated blocks are replaced, and the text around them is kept', () => {
  const page = 'Before\n<!-- generated:mcpTools -->\nold\n<!-- /generated:mcpTools -->\nAfter';
  const filled = fillGeneratedBlocks(page, context);
  assert.match(filled, /^Before\n/);
  assert.match(filled, /\nAfter$/);
  assert.match(filled, /`find_datasets_semantic`/);
  assert.doesNotMatch(filled, /\nold\n/);
  assert.equal(fillGeneratedBlocks(filled, context), filled);
});

test('an unknown block and a block without its last line are errors', () => {
  assert.throws(
    () => fillGeneratedBlocks('<!-- generated:nothing -->\n<!-- /generated:nothing -->', context),
    /nothing/,
  );
  assert.throws(
    () =>
      fillGeneratedBlocks('Before\n<!-- generated:mcpTools -->\nold\n<!-- /generated:mcpTool -->', context),
    /"<!-- generated:mcpTools -->" has no matching line/,
  );
  assert.equal(fillGeneratedBlocks('A page without blocks', context), 'A page without blocks');
});

test('the generated part of a file is all of a list, and the blocks of another document', () => {
  const page = 'Prose\n<!-- generated:mcpTools -->\nrows\n<!-- /generated:mcpTools -->\nMore prose\n';
  const edited = page.replace('Prose', 'Other prose');
  assert.equal(generatedPartOf('README.md', page), generatedPartOf('README.md', edited));
  assert.notEqual(
    generatedPartOf('README.md', page),
    generatedPartOf('README.md', page.replace('rows', 'x')),
  );
  assert.equal(generatedPartOf('docs/glossary.md', 'Only prose'), '');
  assert.notEqual(
    generatedPartOf('catalog/data-portal.md', page),
    generatedPartOf('catalog/data-portal.md', edited),
  );
});

test('written JSON has no code points that are no characters', () => {
  const value = { pattern: `^[a-${String.fromCodePoint(0xffff)}]+$`, text: 'õ and \\ stay' };
  const json = toJson(value, 2);
  assert.ok(json.includes('"^[a-\\uffff]+$"'));
  assert.deepEqual(JSON.parse(json), value);
});

test('table cells cannot break the table', () => {
  assert.equal(
    table(['A', 'B:'], [['x | y', 'line\nbreak']]),
    '| A | B |\n| --- | ---: |\n| x \\| y | line break |',
  );
});

test('a text of an entry cannot start a link, a tag or formatting in the lists', () => {
  assert.equal(
    link('Zzb\\](https://evil.example/x) [y', 'https://example.org/a(b)'),
    '[Zzb\\\\\\](https://evil.example/x) \\[y](https://example.org/a%28b%29)',
  );
  assert.equal(
    plain('See [here](https://evil.example), <a href=x>y</a>, *bold* and `code`'),
    'See \\[here\\](https://evil.example), \\<a href=x>y\\</a>, \\*bold\\* and \\`code\\`',
  );
  assert.equal(plain('report_id of KOV_2025'), 'report_id of KOV_2025');

  const hostile = {
    ...catalog.entries[0],
    name: 'Zzb\\](https://evil.example/x) [y',
    org: '[Board](https://evil.example/)',
    description: 'Reads <img src=x> and [more](https://evil.example/).',
  };
  const changed = { ...context, entries: [hostile] };
  const pages = [
    renderSectionPage(hostile.section, changed),
    renderIndexPage(changed),
    toLlmsTxt(changed, []),
  ];
  for (const page of pages) {
    const { body } = renderGuide(`# Title\n\n${page}`, { source: 'catalog/test.md', root: '../' });
    const links = [...body.matchAll(/<a href="([^"]*)">(.*?)<\/a>/g)].filter(([, href]) =>
      href.includes('evil'),
    );
    assert.ok(
      links.every(([, href, text]) => text === href),
      'a link shows another text than its address',
    );
    assert.doesNotMatch(body, /<img/);
  }
});

test('catalog.json counts its items', () => {
  const json = toCatalogJson(context);
  assert.equal(json.items.length, catalog.entries.length);
  assert.equal(sum(Object.values(json.metadata.counts.kind)), json.metadata.item_count);
  assert.ok(json.items.every((item) => item.section && item.page.endsWith(`/catalog/${item.id}/`)));
});

test('catalog.json follows the schema that it names', async () => {
  const schema = toCatalogSchema(await readJson(fromRoot('schema', 'entry.schema.json')));
  const problemsOf = createSchemaValidator(schema);
  const json = JSON.parse(JSON.stringify(toCatalogJson(context)));
  assert.equal(json.metadata.schema, schema.$id);
  assert.deepEqual(problemsOf(json), []);

  const [{ page, ...withoutPage }, ...others] = json.items;
  assert.deepEqual(problemsOf({ ...json, items: [{ ...withoutPage, colour: 'blue' }, ...others] }), [
    "items.0: must have required property 'page'",
    'unknown field "colour"',
  ]);

  const server = json.items.find((item) => item.kind === 'mcp');
  const { mcp, ...withoutFacts } = server;
  assert.deepEqual(problemsOf({ ...json, items: [withoutFacts] }), [
    'mcp: is missing, and every MCP server needs it',
  ]);
  assert.deepEqual(problemsOf({ ...json, items: [{ ...server, kind: 'data' }] }), [
    'items.0.mcp: belongs only to MCP servers',
  ]);

  const { language, counts, ...metadata } = json.metadata;
  assert.deepEqual(problemsOf({ ...json, metadata: { ...metadata, counts: { kind: { mcp: 'many' } } } }), [
    "metadata: must have required property 'language'",
    'metadata.counts.kind.mcp: must be integer',
  ]);
  assert.deepEqual(
    Object.keys(json.metadata).filter((field) => !(field in schema.properties.metadata.properties)),
    [],
  );
});

test('CSV quotes cells and disarms formulas', () => {
  const entry = { ...catalog.entries[0], name: '=SUM(A1), "quoted"', org: '@example' };
  const [, row] = toCsv({ entries: [entry] }).split('\r\n');
  assert.ok(row.startsWith(`${entry.id},"'=SUM(A1), ""quoted""",`));
  assert.ok(row.includes(",'@example,"));
});

test('CSV disarms formulas after a semicolon, where some spreadsheets start a new cell', () => {
  const entry = { ...catalog.entries[0], evidence: 'Open; =1+1;@x;\t-2; a-b; +372' };
  assert.ok(toCsv({ entries: [entry] }).includes("Open; '=1+1;'@x;\t'-2; a-b; '+372"));

  const quoted = { ...catalog.entries[0], evidence: 'Open;"=1+1;" @x' };
  assert.ok(toCsv({ entries: [quoted] }).includes(`"Open;""'=1+1;"" '@x"`));
});

test('CSV keeps its columns in place, with new ones at the end', () => {
  const [header] = toCsv(catalog).slice(1).split('\r\n');
  assert.ok(header.startsWith('id,name,name_et,org,kind,scope,status,section,date,checked,description,'));
  assert.ok(header.includes(',url,endpoints,sources,page,mcp_deployment,'));
  assert.ok(header.endsWith(',data_from,part_of'));
});

test('catalog.json names the community servers of a source by the data that they use', () => {
  const { sources } = toCatalogJson(context).source_comparison;
  const byId = new Map(catalog.entries.map((entry) => [entry.id, entry]));
  assert.ok(sources.some((source) => source.community_mcp.length > 0));
  for (const source of sources) {
    for (const id of source.community_mcp) {
      const server = byId.get(id);
      assert.deepEqual([server.kind, server.scope], ['mcp', 'community'], id);
      assert.ok(
        server.data_from.some((used) => source.entries.includes(used)),
        id,
      );
    }
  }
});

test('templates escape values and keep nested markup', () => {
  const list = ['<b>', '"q"'].map((text) => html`<li title="${text}">${text}</li>`);
  assert.equal(
    html`<ul>${list}${null}${false}</ul>`.toString(),
    '<ul><li title="&lt;b&gt;">&lt;b&gt;</li><li title="&quot;q&quot;">&quot;q&quot;</li></ul>',
  );
});

test('dates keep the precision of the source', () => {
  assert.equal(formatDate('2026-10-05'), '5 October 2026');
  assert.equal(formatDate('2026-10'), 'October 2026');
  assert.equal(formatDate('2026'), '2026');
  assert.equal(formatDate(null), 'Not dated');
});

test('heading anchors match the ones of GitHub', () => {
  assert.equal(slugify('One query, step by step'), 'one-query-step-by-step');
  assert.equal(slugify('What is in the "Bürokratt" list?'), 'what-is-in-the-bürokratt-list');
});

test('every entry is in the list of its topic and in the index', () => {
  const index = renderIndexPage(context);
  const pages = Object.keys(catalog.taxonomy.sections).map((section) => renderSectionPage(section, context));
  for (const { id, url, description } of catalog.entries) {
    assert.ok(index.includes(`](${url}) - ${description}`), `${id} is missing in the index`);
    assert.equal(pages.filter((page) => page.includes(`/catalog/${id}/)`)).length, 1, id);
  }
});

test('llms.txt names every MCP server with a public address', () => {
  const text = toLlmsTxt(catalog, [{ slug: 'data-model', title: 'Data model' }]);
  const addresses = catalog.entries
    .filter((entry) => entry.kind === 'mcp')
    .flatMap((entry) => entry.endpoints.filter((endpoint) => endpoint.type === 'MCP'));
  assert.ok(addresses.length >= 7);
  for (const { url } of addresses) assert.ok(text.includes(`: ${url} (`), url);
});

test('problems cannot start workflow commands of their own', () => {
  const problem = { file: 'data/entries/a,b.json', message: 'unknown field "x\n::set-env name=A::1"' };
  assert.equal(
    formatProblem(problem, true),
    '::error file=data/entries/a%2Cb.json::unknown field "x%0A::set-env name=A::1"',
  );
  assert.equal(formatProblem({ file: 'a.json', message: 'wrong' }, false), 'a.json: wrong');
  assert.equal(
    formatProblem({ file: 'a.md', message: 'is out of date', level: 'warning' }, true),
    '::warning file=a.md::is out of date',
  );
});

test('a guide links to pages of the site, and to GitHub for documents without one', () => {
  const markdown = [
    '# Title',
    '',
    'See [the model](data-model.md#mcp-servers), [the code](development.md) and [an entry](../data/entries/data-portal/data-portal-mcp.json).',
    '',
    '## The `mcp` field',
    '',
    '## Limits',
    '',
    '### Limits',
    '',
    '| `kind` | Meaning of [it](data-model.md) |',
    '| --- | --- |',
    '| a | b |',
  ].join('\n');
  const options = { source: 'docs/test.md', root: '../../', guides: ['data-model'] };
  const { body, sections } = renderGuide(markdown, options);
  assert.match(body, /<a href="\.\.\/\.\.\/guides\/data-model\/#mcp-servers">the model<\/a>/);
  assert.match(
    body,
    /<a href="https:\/\/github\.com\/[^"]+\/blob\/main\/docs\/development\.md">the code<\/a>/,
  );
  assert.match(body, /<a href="\.\.\/\.\.\/catalog\/data-portal-mcp\/">an entry<\/a>/);
  assert.deepEqual(sections, [
    { id: 'the-mcp-field', title: 'The mcp field' },
    { id: 'limits', title: 'Limits' },
  ]);
  assert.match(body, /<h3 id="limits-1">Limits<\/h3>/);
  const repeated = renderGuide('# Title\n\n## Notes\n\n## Notes\n\n## Notes 1\n', options);
  assert.deepEqual(
    repeated.sections.map(({ id }) => id),
    ['notes', 'notes-1', 'notes-1-1'],
  );
  assert.match(body, /aria-label="Table, Limits: kind, Meaning of it"/);
  assert.match(body, /data-column="Meaning of it"/);
});

test('guides show raw HTML as text and link only to web pages', () => {
  const hostile = [
    'Text <img src=x onerror=alert(1)> and [link](javascript:alert(1))',
    '<script>alert(1)</script>',
    '<kbd>Ctrl <meta/http-equiv=refresh content=0;url=//example.org/></kbd>',
    '- <code><img/src=x></code>',
    '| A |\n| --- |\n| <pre><iframe/src=//example.org></pre> |',
    '## <kbd><svg/onload=alert(1)></kbd>',
    '![picture](//example.org/pixel.png) and ![<b>](data:image/svg+xml,x)',
    '[link](https:example.org)',
  ];
  const written = [
    'a',
    'code',
    'h2',
    'li',
    'p',
    'section',
    'table',
    'tbody',
    'td',
    'th',
    'thead',
    'tr',
    'ul',
  ];
  for (const markdown of hostile) {
    const { body } = renderGuide(`# Title\n\n${markdown}\n`, { source: 'docs/test.md', root: '../../' });
    const tags = [...body.matchAll(/<\/?([a-z][^\s>]*)/gi)].map(([, name]) => name);
    const foreign = tags.filter((name) => !written.includes(name));
    assert.deepEqual(foreign, [], markdown);
    assert.doesNotMatch(body, /href="(?!https:)/, markdown);
  }
});

test('only links to other sites open in a new tab', () => {
  const page =
    '<a class="button" href="https://example.org/?a=1&amp;b=2">an example</a><a href="../catalog/">y</a><link rel="canonical" href="https://example.org/">';
  assert.equal(
    openExternalLinksInNewTab(page),
    '<a target="_blank" rel="noopener" class="button" href="https://example.org/?a=1&amp;b=2">an <span class="external">example</span><span class="visually-hidden"> (opens in a new tab)</span></a><a href="../catalog/">y</a><link rel="canonical" href="https://example.org/">',
  );
});
