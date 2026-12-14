/**
 * Reader for the DCAT-AP export of the Estonian data portal.
 *
 * The export is one machine-generated file with a fixed layout, so targeted patterns are enough
 * and the project does not need an XML parser.
 */

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

/** CDATA sections, whose content is taken as it is, and references to characters. */
const ENCODED = /<!\[CDATA\[([\s\S]*?)\]\]>|&#x([0-9a-f]+);|&#([0-9]+);|&(amp|lt|gt|quot|apos);/gi;

const LAST_CODE_POINT = 0x10ffff;

/** A reference to a character that does not exist stays as it is, so that it cannot stop a refresh. */
const decode = (text) =>
  text.replace(ENCODED, (match, content, hex, decimal, name) => {
    if (content !== undefined) return content;
    if (name) return ENTITIES[name.toLowerCase()];
    const code = hex ? Number.parseInt(hex, 16) : Number(decimal);
    return code <= LAST_CODE_POINT ? String.fromCodePoint(code) : match;
  });

const first = (text, pattern) => {
  const match = text.match(pattern);
  return match ? decode(match[1]).trim() || null : null;
};

/** Matching parts of the XML as they are, for further reading. */
const fragments = (text, pattern) => [...text.matchAll(pattern)].map((match) => match[1]);

const all = (text, pattern) => fragments(text, pattern).map((value) => decode(value).trim());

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
  const distributions = fragments(xml, /<dcat:Distribution>([\s\S]*?)<\/dcat:Distribution>/g);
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

/**
 * Reads the complete response of the ListRecords request. An answer that is not complete is an error,
 * because the registers would otherwise lose the licences and formats of all datasets.
 *
 * @param {string} xml
 */
export function parseExport(xml) {
  const error = first(xml, /<error code="([^"]*)"/);
  if (error) throw new Error(`The export answered with the error "${error}".`);
  if (/<resumptionToken[^>]*>[^<]/.test(xml))
    throw new Error('The export comes in parts, which is not supported.');
  const records = xml.split('<record>').slice(1).map(parseRecord);
  if (records.length === 0) throw new Error('The export has no records.');
  return records;
}
