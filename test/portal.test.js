import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadRegisters } from '../lib/catalog.js';
import { parseExport } from '../lib/portal/export-parser.js';
import { cleanText, linkServices, matchExport, toDataset } from '../lib/portal/registers.js';
import { FACETS, TITLE } from '../site/assets/scripts/register-rows.js';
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
});

test('contact details do not reach the register', () => {
  assert.equal(cleanText(SEARCH_RECORD.dct_descriptionEn), 'Ask [email removed] for more.');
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
  assert.doesNotMatch(JSON.stringify(records), /[\w.%+-]+@[\w-]+\.[a-z]{2,}/i);
  assert.equal(records.datasets.length, snapshot.records.datasets);
  assert.equal(records.dataServices.length, snapshot.records.data_services);
  assert.equal(records.informationHolders.length, snapshot.records.information_holders);
  assert.equal(records.usageStories.length, snapshot.records.usage_stories);
});

test('search indexes keep every record and point to existing values', async () => {
  const registers = await loadRegisters();
  for (const [name, register] of Object.entries(REGISTERS)) {
    const index = buildIndex(register, registers[name]);
    assert.equal(index.rows.length, registers[name].length);
    for (const row of index.rows) {
      assert.ok(row[TITLE], `${name} has a row without a title`);
      index.facets.forEach((facet, position) => {
        for (const value of row[FACETS + position]) assert.ok(facet.values[value], `${name} ${facet.name}`);
      });
    }
  }
});
