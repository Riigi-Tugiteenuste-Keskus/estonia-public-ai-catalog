import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadRegisters } from '../lib/catalog.js';
import { PORTAL_URL } from '../lib/portal/api.js';
import { parseExport } from '../lib/portal/export-parser.js';
import {
  cleanText,
  emptiedRegisters,
  linkServices,
  matchExport,
  toDataService,
  toDataset,
  toInformationHolder,
  toPathSegment,
  toPortalLink,
  toUsageStory,
} from '../lib/portal/registers.js';
import { FACETS, LANGUAGE, LINK, TITLE } from '../site/assets/scripts/register-rows.js';
import { buildIndex, REGISTERS } from '../site/register-index.js';

const EXPORT = `<OAI-PMH><ListRecords><record> <header> <identifier>oai:andmed.eesti.ee:export-1</identifier> </header> <metadata>
<dcat:Dataset><dct:title xml:lang="en"><![CDATA[Stops & lines]]></dct:title> <dct:title xml:lang="et"><![CDATA[Peatused]]></dct:title>
<dct:publisher> <foaf:Agent rdf:about="x"> <foaf:name><![CDATA[Transpordiamet]]></foaf:name> </foaf:Agent> </dct:publisher>
<dct:accessRights><dct:RightsStatement rdf:about="http://publications.europa.eu/resource/authority/access-right/PUBLIC"/></dct:accessRights>
<dct:issued rdf:datatype="d">2021-06-29</dct:issued> <dcat:keyword xml:lang="et"><![CDATA[buss]]></dcat:keyword> <dcat:keyword xml:lang="en"><![CDATA[bus]]></dcat:keyword>
<dcat:theme><skos:Concept rdf:about="http://publications.europa.eu/resource/authority/data-theme/TRAN"><skos:prefLabel>TRAN</skos:prefLabel></skos:Concept></dcat:theme>
<dcat:distribution> <dcat:Distribution> <dcat:accessURL rdf:resource="https://example.org/a?x=1&amp;y=2"/> <dct:license> <dct:LicenseDocument> <rdfs:label>CC_BY_4.0</rdfs:label> </dct:LicenseDocument> </dct:license> <dct:title xml:lang="en"><![CDATA[a.csv]]></dct:title> <dct:format><dct:MediaTypeOrExtent rdf:about="http://publications.europa.eu/resource/authority/file-type/CSV"/></dct:format> </dcat:Distribution> </dcat:distribution>
<dcat:record> <dcat:CatalogRecord rdf:about="https://andmed.eesti.ee/datasets/peatused"><foaf:primaryTopic rdf:resource="y"/><dct:modified rdf:datatype="d">2022-01-02</dct:modified></dcat:CatalogRecord> </dcat:record></dcat:Dataset></metadata> </record></ListRecords></OAI-PMH>`;

const SEARCH_RECORD = {
  dct_identifier: 'search-1',
  ria_slug: 'peatused',
  dct_titleEt: 'Peatused',
  dct_titleEn: 'Stops',
  dct_description: 'Küsi: mari.maasikas@example.ee',
  dct_descriptionEn: 'Ask mari.maasikas@example.ee\nfor more.',
  dct_publisher: 'Transpordiamet',
  dct_accessRights: '',
  dcat_keyword: [{ name: 'buss' }],
  dcat_contactPoint: [{ vcard_fn: 'Mari Maasikas', vcard_hasEmail: 'mari.maasikas@example.ee' }],
};

test('the export parser reads a record', () => {
  assert.deepEqual(parseExport(EXPORT), [
    {
      id: 'export-1',
      url: 'https://andmed.eesti.ee/datasets/peatused',
      title_et: 'Peatused',
      publisher_et: 'Transpordiamet',
      access: 'PUBLIC',
      keywords: ['bus'],
      themes: ['TRAN'],
      issued: '2021-06-29',
      modified: null,
      record_modified: '2022-01-02',
      distributions: [
        { title: 'a.csv', url: 'https://example.org/a?x=1&y=2', format: 'CSV', license: 'CC_BY_4.0' },
      ],
    },
  ]);
});

test('entities are decoded once', () => {
  const address = 'https://example.org/?q=&amp;quot;a&amp;quot;&amp;amp;b=1';
  const [record] = parseExport(EXPORT.replace('https://example.org/a?x=1&amp;y=2', address));
  assert.equal(record.distributions[0].url, 'https://example.org/?q=&quot;a&quot;&amp;b=1');
  assert.equal(parseExport(EXPORT.replace('a.csv', 'a &lt; b'))[0].distributions[0].title, 'a &lt; b');
  const title = (xml) => parseExport(EXPORT.replace('<![CDATA[a.csv]]>', xml))[0].distributions[0].title;
  assert.equal(title('a &lt; &#228;&#xE4; &#12ab; &#x110000;'), 'a < ää &#12ab; &#x110000;');
  assert.equal(title('<![CDATA[a]]]]><![CDATA[> &amp;]]>'), 'a]]> &amp;');
});

test('an export that is not complete is an error', () => {
  assert.throws(() => parseExport('<OAI-PMH><error code="badArgument">x</error></OAI-PMH>'), /badArgument/);
  assert.throws(() => parseExport('<OAI-PMH><ListRecords></ListRecords></OAI-PMH>'), /no records/);
  assert.throws(() => parseExport(`${EXPORT}<resumptionToken>next</resumptionToken>`), /in parts/);
});

test('records join by page, title and publisher when identifiers differ', () => {
  const { matches, counts } = matchExport([SEARCH_RECORD], parseExport(EXPORT));
  assert.deepEqual(counts, { by_identifier: 0, by_page_title_publisher: 1, unmatched: 0 });

  const { serviceIds } = linkServices(
    [{ id: 'service-1', relatedDatasets: [{ id: 'old', slug: 'peatused' }] }],
    [SEARCH_RECORD],
  );
  const dataset = toDataset(SEARCH_RECORD, matches.get('search-1'), {
    organisations: { Transpordiamet: 'Transport Administration' },
    hvdIds: new Set(),
    itsnapIds: new Set(['search-1']),
    serviceIds,
  });
  assert.equal(dataset.export_id, 'export-1');
  assert.equal(dataset.access, 'PUBLIC');
  assert.deepEqual([dataset.publisher, dataset.publisher_et], ['Transport Administration', 'Transpordiamet']);
  assert.deepEqual(
    [dataset.licenses, dataset.formats, dataset.services],
    [['CC_BY_4.0'], ['CSV'], ['service-1']],
  );
  assert.equal(dataset.hvd, undefined);
  assert.equal(dataset.itsnap, true);
  assert.equal(dataset.url, 'https://andmed.eesti.ee/datasets/peatused');
});

test('links to portal pages write brackets as the portal does, and the export is still joined', () => {
  assert.equal(toPathSegment('abordid-(2000-2019)'), 'abordid-%282000-2019%29');
  assert.equal(toPathSegment("tht003:-arsti-andmed.-a'b*c_d"), "tht003:-arsti-andmed.-a'b*c_d");
  assert.equal(toPathSegment('"erni" + 50%'), '%22erni%22%20%2B%2050%25');

  const bracketed = { ...SEARCH_RECORD, ria_slug: 'peatused-(2024)' };
  const exported = parseExport(
    EXPORT.replace('/datasets/peatused"', '/datasets/peatused-(2024)"').replace(
      'https://example.org/a?x=1&amp;y=2',
      'https://andmed.eesti.ee/datasets/peatused-(2024)',
    ),
  );
  assert.equal(matchExport([bracketed], exported).counts.by_page_title_publisher, 1);
  const dataset = toDataset(bracketed, exported[0], {
    organisations: {},
    hvdIds: new Set(),
    itsnapIds: new Set(),
    serviceIds: new Map(),
  });
  assert.equal(dataset.url, 'https://andmed.eesti.ee/datasets/peatused-%282024%29');
  assert.equal(dataset.distributions[0].url, dataset.url);

  for (const url of [
    'https://andmed.eesti.ee/datasets/a-%22b%22',
    'https://andmed.eesti.ee/datasets/a/(b)',
    'https://andmed.eesti.ee/datasets/50%-x',
    'https://example.org/(a)',
    undefined,
  ]) {
    assert.equal(toPortalLink(url), url, url);
  }
});

test('committed registers write brackets in links to portal pages as the portal does', async () => {
  const { datasets, dataServices, informationHolders, usageStories } = await loadRegisters();
  const linksIn = (value) =>
    typeof value === 'string'
      ? [value].filter((text) => text.startsWith(`${PORTAL_URL}/`) && !text.startsWith(`${PORTAL_URL}/api/`))
      : Object.values(value ?? {}).flatMap(linksIn);
  const links = linksIn([datasets, dataServices, informationHolders, usageStories]);
  assert.ok(links.length > 8000);
  assert.deepEqual(
    links.filter((url) => /[()]/.test(url)),
    [],
  );
});

test('contact details do not reach the register', () => {
  assert.equal(cleanText(SEARCH_RECORD.dct_descriptionEn), 'Ask [email removed] for more.');
  assert.equal(
    cleanText('Küsi õie.mägi@tallinn.ee või jüri@äripäev.ee.'),
    'Küsi [email removed] või [email removed].',
  );
  assert.equal(
    cleanText('Saatke (mari.maasikas [ät] example.ee) or mari (at) example.org'),
    'Saatke ([email removed]) or [email removed]',
  );
  assert.equal(cleanText('Meet at example.org [at 10.30]'), 'Meet at example.org [at 10.30]');
  assert.equal(
    cleanText('Kirjuta mari[at]example[dot]ee, mari @ example.ee või mari(ät)example(punkt)ee.'),
    'Kirjuta [email removed], [email removed] või [email removed].',
  );
  assert.equal(cleanText('3 tk @ 2.50 eurot, vt tabel @ lisa 4.'), '3 tk @ 2.50 eurot, vt tabel @ lisa 4.');
  assert.equal(
    cleanText('Kontakt: Mari Maasikas, isikukood 38001085718, registrikood 70000562.'),
    'Kontakt: Mari Maasikas, isikukood [personal code removed], registrikood 70000562.',
  );
  assert.equal(
    cleanText('Number 38001085719 and id f71b9bb4-51908200674e.'),
    'Number 38001085719 and id f71b9bb4-51908200674e.',
  );
  assert.equal(
    cleanText('PNOEE-38001085718, EE38001085718 ja IK 38001085718-ga seotud.'),
    'PNOEE-[personal code removed], EE[personal code removed] ja IK [personal code removed]-ga seotud.',
  );
  assert.equal(
    cleanText('Viitenumber 138001085718 ja 380010857181.'),
    'Viitenumber 138001085718 ja 380010857181.',
  );

  const started = performance.now();
  cleanText('a'.repeat(200_000));
  assert.ok(performance.now() - started < 1000, 'a long text without an address takes too long');

  const noisy = toDataset(
    {
      ...SEARCH_RECORD,
      dcat_keyword: [{ name: 'mari.maasikas@example.ee' }, { name: 'buss' }],
      dcat_landingPage: 'mailto:mari.maasikas@example.ee',
    },
    { keywords: ['ask mari.maasikas@example.ee'], distributions: [] },
    { organisations: {}, hvdIds: new Set(), itsnapIds: new Set(), serviceIds: new Map() },
  );
  assert.deepEqual(
    [noisy.keywords, noisy.keywords_et],
    [['ask [email removed]'], ['[email removed]', 'buss']],
  );
  assert.equal(noisy.landing_page, undefined);
  const dataset = toDataset(SEARCH_RECORD, undefined, {
    organisations: {},
    hvdIds: new Set(),
    itsnapIds: new Set(),
    serviceIds: new Map(),
  });
  assert.doesNotMatch(JSON.stringify(dataset), /maasikas/i);
});

test('committed registers have no email addresses and match the snapshot', async () => {
  const registers = await loadRegisters();
  const { snapshot, ...records } = registers;
  for (const [name, register] of Object.entries(records)) {
    const text = JSON.stringify(register);
    assert.doesNotMatch(text, /[\p{L}\p{N}._%+-]+@[\p{L}\p{N}-]+\.\p{L}{2,}/u, name);
    assert.doesNotMatch(text, /\p{L}\s*[[({]\s*(?:at|ät|@)\s*[\])}]\s*\p{L}/iu, name);
    assert.doesNotMatch(text, /\p{L}\s@\s[\p{L}\p{N}-]+\.\p{L}{2,}/u, name);
    assert.doesNotMatch(text, /mailto:/i, name);
  }
  assert.equal(records.datasets.length, snapshot.records.datasets);
  assert.equal(records.dataServices.length, snapshot.records.data_services);
  assert.equal(records.informationHolders.length, snapshot.records.information_holders);
  assert.equal(records.usageStories.length, snapshot.records.usage_stories);
  for (const [name, register] of Object.entries(records)) {
    const repeated = register.filter(
      (record) => record.publisher_et && record.publisher_et === record.publisher,
    );
    assert.deepEqual(repeated, [], `${name} repeats a publisher as its Estonian name`);
  }
});

test('search indexes keep every record and point to existing values', async () => {
  const registers = await loadRegisters();
  for (const [name, register] of Object.entries(REGISTERS)) {
    const index = buildIndex(register, registers[name]);
    assert.equal(index.rows.length, registers[name].length);
    for (const row of index.rows) {
      assert.ok(row[TITLE], `${name} has a row without a title`);
      if (row[LINK]) assert.match(index.baseUrl + row[LINK], /^https?:\/\//, `${name}: ${row[TITLE]}`);
      index.facets.forEach((facet, position) => {
        for (const value of row[FACETS + position]) assert.ok(facet.values[value], `${name} ${facet.name}`);
        // Filters compare whole values, and spaces at the ends are lost in the address.
        for (const value of facet.values) assert.equal(value, value.trim(), `${name} ${facet.name}`);
      });
    }
  }
});

test('records with the same title can be told apart', () => {
  const service = (dataset) => ({ title: 'Gateway', datasets: [{ title: dataset, title_et: 'Andmed' }] });
  const { rows } = buildIndex(REGISTERS.dataServices, [
    service('Roads'),
    service('Signs'),
    { title: 'Maps' },
  ]);
  assert.deepEqual(
    rows.map((row) => row[TITLE]),
    ['Gateway (Roads)', 'Gateway (Signs)', 'Maps'],
  );
});

test('titles that exist only in Estonian are marked as Estonian', () => {
  const titles = [
    { title: 'Roads', title_et: 'Teed' },
    { title: 'Eesti teed' },
    { title: 'Corpus of texts' },
  ];
  const { rows } = buildIndex(REGISTERS.datasets, titles);
  assert.deepEqual(
    rows.map((row) => [row[TITLE], row[LANGUAGE]]),
    [
      ['Corpus of texts', ''],
      ['Eesti teed', 'et'],
      ['Roads', ''],
    ],
  );
});

test('a register cannot link to anything but web pages', () => {
  const record = { register: 'kratid', title: 'Sample', project_url: 'javascript:alert(1)' };
  assert.throws(
    () => buildIndex(REGISTERS.aiUseCases, [record]),
    /"Sample" has the unexpected address javascript:/,
  );
  const dataset = { title: 'Sample', title_et: 'Näidis', url: 'https://example.org/datasets/a' };
  assert.throws(() => buildIndex(REGISTERS.datasets, [dataset]), /unexpected address https:\/\/example\.org/);
});

test('services, holders and stories get English names and public addresses', () => {
  const organisations = { Statistikaamet: 'Statistics Estonia' };
  const service = toDataService(
    {
      id: 's',
      title: 'Teenus',
      titleEn: 'Service',
      updatedAt: '2026-12-11T16:42:46.013Z',
      organizationName: 'Statistikaamet',
      licence: { code: 'CC_BY_4.0' },
      serviceEndpoints: [{ endpointUrl: 'https://example.org/api' }],
      serviceEndpointDescriptions: [{ endpointDescription: 'Küsi:\n\nmari@example.ee' }],
      serviceQualityUrls: ['https://example.org/docs'],
      relatedDatasets: [{ id: 'd', slug: 'andmed', title: 'Andmed', titleEn: 'Data' }],
      contactPoint: { name: 'Mari Maasikas' },
    },
    { organisations, links: new Map([['s/d', 'catalog-d']]) },
  );
  assert.deepEqual(service, {
    id: 's',
    title: 'Service',
    title_et: 'Teenus',
    publisher: 'Statistics Estonia',
    publisher_et: 'Statistikaamet',
    updated: '2026-12-11',
    license: 'CC_BY_4.0',
    endpoints: ['https://example.org/api'],
    documentation: ['Küsi: [email removed]', 'https://example.org/docs'],
    datasets: [
      { id: 'catalog-d', title: 'Data', title_et: 'Andmed', url: 'https://andmed.eesti.ee/datasets/andmed' },
    ],
  });

  const holder = toInformationHolder(
    {
      id: 'h',
      name: ' Statistikaamet ',
      slug: 'statistikaamet',
      description: '',
      datasetCount: 2,
      usageStoryCount: 0,
    },
    { organisations },
  );
  assert.deepEqual(
    [holder.name, holder.name_et, holder.datasets],
    ['Statistics Estonia', 'Statistikaamet', 2],
  );
  assert.equal(holder.url, 'https://andmed.eesti.ee/information-holders/statistikaamet');

  const sameInBoth = toInformationHolder(
    { id: 'i', name: 'Elering AS', slug: 'elering', description: '' },
    { organisations: { 'Elering AS': 'Elering AS' } },
  );
  assert.deepEqual([sameInBoth.name, 'name_et' in sameInBoth], ['Elering AS', false]);

  const story = toUsageStory(
    {
      id: 'u',
      name: 'Lugu',
      nameEn: 'Story',
      description: 'Kirjeldus',
      descriptionEn: 'Text',
      slug: 'lugu',
      organizationName: 'Uus Asutus',
      organizationNameEn: 'New Board',
      themes: [{ nameEn: 'Environment' }],
    },
    { organisations },
  );
  assert.deepEqual([story.title, story.publisher, story.themes], ['Story', 'New Board', ['Environment']]);
  assert.equal(story.publisher_et, 'Uus Asutus');

  const sameName = toUsageStory(
    {
      id: 'v',
      name: 'Lugu',
      description: 'Kirjeldus',
      slug: 'lugu',
      organizationName: 'Elisa Eesti AS',
      organizationNameEn: 'Elisa Eesti AS',
      themes: [],
    },
    { organisations },
  );
  assert.deepEqual([sameName.publisher, 'publisher_et' in sameName], ['Elisa Eesti AS', false]);
});

test('a refresh that would empty a register is recognised', () => {
  const before = { datasets: 8494, data_services: 55, usage_stories: 141 };
  assert.deepEqual(emptiedRegisters(before, { datasets: 8600, data_services: 40, usage_stories: 141 }), []);
  assert.deepEqual(emptiedRegisters(before, { datasets: 0, data_services: 55, usage_stories: 70 }), [
    'datasets',
    'usage_stories',
  ]);
  assert.deepEqual(emptiedRegisters(before, { datasets: 8494 }), ['data_services', 'usage_stories']);
});

test('a service without a publisher has a place in the index', () => {
  const service = { id: 's', title: 'Service', datasets: [], endpoints: ['https://example.org/api'] };
  const { facets, rows } = buildIndex(REGISTERS.dataServices, [service]);
  assert.deepEqual(facets[0].values, ['Publisher not named']);
  assert.equal(rows.length, 1);
});
