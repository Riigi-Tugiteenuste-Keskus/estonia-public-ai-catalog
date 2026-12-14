import { PORTAL_URL } from './api.js';

/** Email addresses, also in the form "name [at] example.org". */
const EMAIL =
  /[\p{L}\p{N}._%+-]+(?:@|\s*[[({]\s*(?:at|ät|@)\s*[\])}]\s*)[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)+/giu;

/** Single-line text without email addresses. Contact details stay in the source record. */
export function cleanText(text) {
  if (!text) return null;
  return text.replace(EMAIL, '[email removed]').replace(/\s+/g, ' ').trim() || null;
}

const unique = (values) => [...new Set(values.filter(Boolean))].sort();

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

const publisherFields = (name, organisations) => {
  const et = cleanText(name);
  return { publisher: organisations[et] ?? et, publisher_et: organisations[et] ? et : null };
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
      url: datasetUrl(record.ria_slug),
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

const datasetUrl = (slug) => `${PORTAL_URL}/datasets/${slug}`;

export function toDataset(record, exported, { organisations, hvdIds, itsnapIds, serviceIds }) {
  const id = record.dct_identifier;
  const distributions = (exported?.distributions ?? []).map((item) =>
    compact({ ...item, title: cleanText(item.title) }),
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
    keywords: unique(exported?.keywords ?? []),
    keywords_et: unique(record.dcat_keyword.map((keyword) => keyword.name)),
    issued: record.dct_issued ?? exported?.issued,
    modified: record.dct_modified ?? exported?.modified,
    record_modified: exported?.record_modified,
    landing_page: record.dcat_landingPage,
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
  const name = cleanText(record.name);
  return compact({
    id: record.id,
    name: organisations[name] ?? name,
    name_et: organisations[name] ? name : null,
    description_et: cleanText(record.description),
    url: `${PORTAL_URL}/information-holders/${record.slug}`,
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
    url: `${PORTAL_URL}/usage-stories/${record.slug}`,
  });
}
