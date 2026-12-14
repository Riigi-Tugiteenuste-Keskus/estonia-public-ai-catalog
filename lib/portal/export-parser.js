/**
 * Reader for the DCAT-AP export of the Estonian data portal.
 *
 * The export is one machine-generated file with a fixed layout, so targeted patterns are enough
 * and the project does not need an XML parser.
 */

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

function decode(text) {
  const cdata = text.match(/^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/);
  if (cdata) return cdata[1];
  return text
    .replace(/&#(x?)([0-9a-f]+);/gi, (_, hex, code) =>
      String.fromCodePoint(Number.parseInt(code, hex ? 16 : 10)),
    )
    .replace(/&(amp|lt|gt|quot|apos);/g, (_, name) => ENTITIES[name]);
}

const first = (text, pattern) => {
  const match = text.match(pattern);
  return match ? decode(match[1]).trim() || null : null;
};

const all = (text, pattern) => [...text.matchAll(pattern)].map((match) => decode(match[1]).trim());

const lastSegment = (uri) => uri?.split(/[/#]/).at(-1) ?? null;

const inLanguage = (tag, language) => new RegExp(`<${tag} xml:lang="${language}">([\\s\\S]*?)</${tag}>`);

function parseDistribution(xml) {
  return {
    title: first(xml, /<dct:title[^>]*>([\s\S]*?)<\/dct:title>/),
    url:
      first(xml, /<dcat:downloadURL rdf:resource="([^"]*)"/) ??
      first(xml, /<dcat:accessURL rdf:resource="([^"]*)"/),
    format: lastSegment(first(xml, /<dct:format><dct:MediaTypeOrExtent rdf:about="([^"]*)"/)),
    license: first(xml, /<dct:LicenseDocument>\s*<rdfs:label>([\s\S]*?)<\/rdfs:label>/),
  };
}

function parseRecord(xml) {
  const distributions = all(xml, /<dcat:Distribution>([\s\S]*?)<\/dcat:Distribution>/g);
  const head = xml.split('<dcat:distribution>')[0];
  return {
    id: first(xml, /<identifier>oai:andmed\.eesti\.ee:([^<]+)<\/identifier>/),
    url: first(xml, /<dcat:CatalogRecord rdf:about="([^"]*)"/),
    title_et: first(head, inLanguage('dct:title', 'et')),
    publisher_et: first(head, /<dct:publisher>[\s\S]*?<foaf:name>([\s\S]*?)<\/foaf:name>/),
    access: first(head, /authority\/access-right\/([A-Z_]+)"/),
    keywords: all(head, /<dcat:keyword xml:lang="en">([\s\S]*?)<\/dcat:keyword>/g),
    themes: all(head, /authority\/data-theme\/([A-Z_]+)"/g),
    issued: first(head, /<dct:issued[^>]*>([^<]*)<\/dct:issued>/),
    modified: first(head, /<dct:modified[^>]*>([^<]*)<\/dct:modified>/),
    record_modified: first(xml, /<foaf:primaryTopic[^>]*\/>\s*<dct:modified[^>]*>([^<]*)<\/dct:modified>/),
    distributions: distributions.map(parseDistribution),
  };
}

/** @param {string} xml complete response of the ListRecords request */
export function parseExport(xml) {
  return xml.split('<record>').slice(1).map(parseRecord);
}
