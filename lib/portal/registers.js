import { PORTAL_URL } from './api.js';

const NAME = String.raw`[\p{L}\p{N}._%+-]{1,64}`;
const LABEL = String.raw`[\p{L}\p{N}-]{1,63}`;
const AT_IN_BRACKETS = String.raw`\s*[[({]\s*(?:at|ät|@)\s*[\])}]\s*`;
const DOT = String.raw`(?:\.|\s*[[({]\s*(?:dot|punkt)\s*[\])}]\s*)`;

/**
 * Email addresses, also written as "name [at] example.org", "name@example[dot]org" or "name @ example.org".
 * The parts have a longest length, so that a long text without an address is read only once.
 */
const EMAIL = new RegExp(
  String.raw`${NAME}(?:(?:@|${AT_IN_BRACKETS})${LABEL}(?:${DOT}${LABEL})+|\s@\s${LABEL}(?:\.${LABEL})*\.\p{L}{2,24})`,
  'giu',
);

const ELEVEN_DIGITS = /(?<!\d)[1-6]\d{10}(?![\p{L}\p{N}])/gu;
const CHECK_WEIGHTS = [
  [1, 2, 3, 4, 5, 6, 7, 8, 9, 1],
  [3, 4, 5, 6, 7, 8, 9, 1, 2, 3],
];

/** True for an Estonian personal identification code: a date of birth with a matching check digit. */
function isPersonalCode(code) {
  const digits = [...code].map(Number);
  const [month, day] = [Number(code.slice(3, 5)), Number(code.slice(5, 7))];
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const remainders = CHECK_WEIGHTS.map(
    (weights) => weights.reduce((total, weight, place) => total + weight * digits[place], 0) % 11,
  );
  return digits[10] === (remainders.find((remainder) => remainder < 10) ?? 0);
}

/** Single-line text without email addresses and personal codes. Contact details stay in the source record. */
export function cleanText(text) {
  if (!text) return null;
  return (
    text
      .replace(EMAIL, '[email removed]')
      .replace(ELEVEN_DIGITS, (code) => (isPersonalCode(code) ? '[personal code removed]' : code))
      .replace(/\s+/g, ' ')
      .trim() || null
  );
}

const webAddress = (url) => (/^https?:\/\//i.test(url ?? '') ? url : null);

/**
 * A name in the address of a portal page, written as the portal's own links write it. The router of the
 * portal reads a bare bracket as the start of a second route and shows an error page.
 */
export const toPathSegment = (name) =>
  encodeURIComponent(name)
    .replace(/%(?:40|3A|24|2C|26)/g, (code) => decodeURIComponent(code))
    .replaceAll('(', '%28')
    .replaceAll(')', '%29');

const pageOf = (folder, name) => `${PORTAL_URL}/${folder}/${toPathSegment(name)}`;

const DATASET_PAGE = `${PORTAL_URL}/datasets/`;
const datasetUrl = (slug) => pageOf('datasets', slug);

/** A link of a publisher to a dataset page of the portal, written so that the page opens. Other links stay. */
export function toPortalLink(url) {
  const name = url?.startsWith(DATASET_PAGE) ? url.slice(DATASET_PAGE.length) : '';
  if (!name || /[/?#]/.test(name)) return url;
  try {
    return datasetUrl(decodeURIComponent(name));
  } catch {
    return url;
  }
}

const unique = (values) => [...new Set(values.filter(Boolean))].sort();

/**
 * Names of the registers that lost more than half of their records since the last refresh. That points to
 * a fault of the portal, which can answer with an empty list.
 *
 * @param {Record<string, number>} before Number of records by register.
 * @param {Record<string, number>} after
 */
export const emptiedRegisters = (before, after) =>
  Object.keys(before).filter((name) => (after[name] ?? 0) < before[name] / 2);

/**
 * English text in the main field and the Estonian text in the "_et" field. When there is no
 * separate English text, the main field holds the Estonian one.
 */
function bilingual(field, english, estonian) {
  const en = cleanText(english);
  const et = cleanText(estonian);
  if (!en || en === et) return { [field]: et };
  return { [field]: en, [`${field}_et`]: et };
}

/** Drops null and empty values to keep large registers compact. */
function compact(record) {
  return Object.fromEntries(
    Object.entries(record).filter(([, value]) => {
      if (value === null || value === undefined || value === false || value === '') return false;
      return !(Array.isArray(value) && value.length === 0);
    }),
  );
}

/** The English name of an organisation, and the Estonian one when it is another name. */
const namesOf = (name, organisations) => {
  const et = cleanText(name);
  const en = organisations[et];
  return [en ?? et, en && en !== et ? et : null];
};

const publisherFields = (name, organisations) => {
  const [publisher, publisher_et] = namesOf(name, organisations);
  return { publisher, publisher_et };
};

const matchKey = ({ url, title_et, publisher_et }) =>
  [url, cleanText(title_et), cleanText(publisher_et)].join('|').toLowerCase();

/**
 * Joins search records with the DCAT-AP export. Identifiers differ for a third of the records,
 * so the catalog page, title and publisher serve as the second key.
 */
export function matchExport(searchRecords, exportRecords) {
  const byId = new Map(exportRecords.map((record) => [record.id, record]));
  const byPage = new Map(exportRecords.map((record) => [matchKey(record), record]));
  const matches = new Map();
  const counts = { by_identifier: 0, by_page_title_publisher: 0, unmatched: 0 };

  for (const record of searchRecords) {
    const id = record.dct_identifier;
    const page = matchKey({
      // The export writes the address with bare brackets.
      url: `${DATASET_PAGE}${record.ria_slug}`,
      title_et: record.dct_titleEt,
      publisher_et: record.dct_publisher,
    });
    if (byId.has(id)) {
      matches.set(id, byId.get(id));
      counts.by_identifier += 1;
    } else if (byPage.has(page)) {
      matches.set(id, byPage.get(page));
      counts.by_page_title_publisher += 1;
    } else {
      counts.unmatched += 1;
    }
  }
  return { matches, counts };
}

export function toDataset(record, exported, { organisations, hvdIds, itsnapIds, serviceIds }) {
  const id = record.dct_identifier;
  const distributions = (exported?.distributions ?? []).map((item) =>
    compact({ ...item, title: cleanText(item.title), url: toPortalLink(item.url) }),
  );
  return compact({
    id,
    ...bilingual('title', record.dct_titleEn, record.dct_titleEt),
    ...bilingual('description', record.dct_descriptionEn, record.dct_description),
    ...publisherFields(record.dct_publisher, organisations),
    url: datasetUrl(record.ria_slug),
    access: record.dct_accessRights || exported?.access,
    licenses: unique(distributions.map((item) => item.license)),
    formats: unique(distributions.map((item) => item.format)),
    themes: unique(exported?.themes ?? []),
    keywords: unique((exported?.keywords ?? []).map(cleanText)),
    keywords_et: unique(record.dcat_keyword.map((keyword) => cleanText(keyword.name))),
    issued: record.dct_issued ?? exported?.issued,
    modified: record.dct_modified ?? exported?.modified,
    record_modified: exported?.record_modified,
    landing_page: toPortalLink(webAddress(record.dcat_landingPage)),
    hvd: hvdIds.has(id),
    itsnap: itsnapIds.has(id),
    services: serviceIds.get(id) ?? [],
    export_id: exported && exported.id !== id ? exported.id : null,
    distributions,
  });
}

/** Maps every related dataset of a service to the identifier used in the dataset register. */
export function linkServices(services, searchRecords) {
  const ids = new Set(searchRecords.map((record) => record.dct_identifier));
  const bySlug = new Map(searchRecords.map((record) => [record.ria_slug, record.dct_identifier]));
  const links = new Map();
  const serviceIds = new Map();
  for (const service of services) {
    for (const related of service.relatedDatasets) {
      const datasetId = ids.has(related.id) ? related.id : (bySlug.get(related.slug) ?? null);
      links.set(`${service.id}/${related.id}`, datasetId);
      if (datasetId) serviceIds.set(datasetId, [...(serviceIds.get(datasetId) ?? []), service.id]);
    }
  }
  return { links, serviceIds };
}

export function toDataService(record, { organisations, links }) {
  return compact({
    id: record.id,
    ...bilingual('title', record.titleEn, record.title),
    ...publisherFields(record.organizationName, organisations),
    updated: record.updatedAt?.slice(0, 10),
    license: record.licence?.code,
    endpoints: unique(record.serviceEndpoints.map((endpoint) => endpoint.endpointUrl)),
    documentation: unique(
      [...record.serviceEndpointDescriptions, ...record.serviceQualityUrls].map((item) =>
        cleanText(item?.url ?? item?.endpointDescription ?? (typeof item === 'string' ? item : null)),
      ),
    ),
    datasets: record.relatedDatasets.map((related) =>
      compact({
        id: links.get(`${record.id}/${related.id}`),
        ...bilingual('title', related.titleEn, related.title),
        url: datasetUrl(related.slug),
      }),
    ),
  });
}

export function toInformationHolder(record, { organisations }) {
  const [name, name_et] = namesOf(record.name, organisations);
  return compact({
    id: record.id,
    name,
    name_et,
    description_et: cleanText(record.description),
    url: pageOf('information-holders', record.slug),
    datasets: record.datasetCount,
    series: record.seriesCount,
    data_services: record.dataServiceCount,
    vocabularies: record.businessVocabularyCount + record.dataVocabularyCount,
    usage_stories: record.usageStoryCount,
  });
}

export function toUsageStory(record, { organisations }) {
  return compact({
    id: record.id,
    ...bilingual('title', record.nameEn, record.name),
    ...bilingual('description', record.descriptionEn, record.description),
    ...publisherFields(record.organizationName, {
      [cleanText(record.organizationName)]: cleanText(record.organizationNameEn),
      ...organisations,
    }),
    themes: unique(record.themes.map((theme) => theme.nameEn)),
    created: record.createdAt?.slice(0, 10),
    updated: record.updatedAt?.slice(0, 10),
    url: pageOf('usage-stories', record.slug),
  });
}
