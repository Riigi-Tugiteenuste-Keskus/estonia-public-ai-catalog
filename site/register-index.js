/**
 * Compact search indexes for the register pages.
 *
 * The layout of a row is in assets/scripts/register-rows.js. A facet of a row is a list of positions
 * in the values of that facet, so that repeated names are stored once.
 */
import { countBy, formatDate, plural } from '../lib/text.js';

const FORMAT_NAMES = {
  OTHER: 'Other format',
  WFS_SRVC: 'WFS',
  WMS_SRVC: 'WMS',
  WMTS_SRVC: 'WMTS',
  GEO_JSON: 'GeoJSON',
};

const ACCESS_NAMES = { PUBLIC: 'Public', RESTRICTED: 'Restricted' };

/** EU data theme vocabulary. */
const THEME_NAMES = {
  AGRI: 'Agriculture, fisheries, forestry and food',
  ECON: 'Economy and finance',
  EDUC: 'Education, culture and sport',
  ENER: 'Energy',
  ENVI: 'Environment',
  GOVE: 'Government and public sector',
  HEAL: 'Health',
  JUST: 'Justice, legal system and public safety',
  REGI: 'Regions and cities',
  SOCI: 'Population and society',
  TECH: 'Science and technology',
  TRAN: 'Transport',
};

const USE_CASE_REGISTERS = {
  kratid: { label: 'Kratid.ee', url: 'https://www.kratid.ee/kasutuslood-kratid' },
  pstw: {
    label: 'Public Sector Tech Watch',
    url: 'https://interoperable-europe.ec.europa.eu/collection/public-sector-tech-watch/pstw-cases-viewer-data-download',
  },
  'ai-watch': {
    label: 'AI Watch',
    url: 'https://data.jrc.ec.europa.eu/dataset/7342ea15-fd4f-4184-9603-98bd87d8239a',
  },
};

const PORTAL_DATASETS = 'https://andmed.eesti.ee/datasets/';

const licenceName = (code) => (code === 'other' ? 'Other licence' : code.replaceAll('_', ' '));

function shorten(text, length) {
  if (!text || text.length <= length) return text ?? '';
  const space = text.lastIndexOf(' ', length);
  return `${text.slice(0, space > 0 ? space : length).replace(/[,.;:]$/, '')} ...`;
}

/** A dataset without a separate English title has an Estonian one, apart from a few written in English. */
const languageOf = ({ title, title_et }) => (title_et || /\b(of|the|for)\b/.test(title) ? 'en' : 'et');

const collections = (dataset) =>
  [dataset.hvd && 'High-value dataset', dataset.itsnap && 'Mobility and transport data'].filter(Boolean);

/**
 * @typedef {object} Register
 * @property {string} slug Folder under registers/ on the site.
 * @property {string} file File in data/registers.
 * @property {string} title
 * @property {string} noun Plural noun for the number of results.
 * @property {string} summary
 * @property {string} [guide] Guide that explains the register.
 * @property {string} [baseUrl] Start of every link, to keep the index small.
 * @property {boolean} [copyId] Shows a button that copies the identifier.
 * @property {{ name: string, label: string, all?: string, values: (record: object) => string[] }[]} facets
 *   Facets with "all" become drop-down filters, the others are only shown and searched.
 * @property {(record: object) => RecordText} describe
 *
 * @typedef {object} RecordText
 * @property {string} title
 * @property {string} [alternative] Estonian title next to an English one.
 * @property {string} [language] Language of the title, English by default.
 * @property {string} [detail] Tells records with the same title apart.
 * @property {string} [url]
 * @property {string} [text]
 */

/** @type {Record<string, Register>} */
export const REGISTERS = {
  datasets: {
    slug: 'datasets',
    file: 'datasets.jsonl',
    title: 'Datasets',
    noun: 'datasets',
    summary:
      'Metadata of the Estonian data portal. English titles come from the portal and are mostly machine translated.',
    guide: 'dataset-register',
    baseUrl: PORTAL_DATASETS,
    copyId: true,
    facets: [
      {
        name: 'publisher',
        label: 'Publisher',
        all: 'All publishers',
        values: (r) => [r.publisher ?? 'Publisher not named'],
      },
      {
        name: 'theme',
        label: 'Theme',
        all: 'All themes',
        values: (r) => (r.themes ?? []).map((code) => THEME_NAMES[code] ?? code),
      },
      {
        name: 'licence',
        label: 'Licence',
        all: 'All licences',
        values: (r) => (r.licenses ?? ['No licence code']).map(licenceName),
      },
      {
        name: 'format',
        label: 'Format',
        all: 'All formats',
        values: (r) => (r.formats ?? []).map((code) => FORMAT_NAMES[code] ?? code),
      },
      {
        name: 'access',
        label: 'Access',
        all: 'All codes',
        values: (r) => [ACCESS_NAMES[r.access] ?? 'Access not stated'],
      },
      { name: 'collection', label: 'Collection', all: 'All collections', values: collections },
    ],
    describe: (r) => ({ title: r.title, alternative: r.title_et, language: languageOf(r), url: r.url }),
  },
  dataServices: {
    slug: 'data-services',
    file: 'data-services.json',
    title: 'Data services',
    noun: 'data services',
    summary: 'Services described in the Estonian data portal. A record does not promise anonymous access.',
    guide: 'dataset-register',
    facets: [
      {
        name: 'publisher',
        label: 'Publisher',
        all: 'All publishers',
        values: (r) => [r.publisher ?? 'Publisher not named'],
      },
      {
        name: 'licence',
        label: 'Licence',
        all: 'All licences',
        values: (r) => [licenceName(r.license ?? 'No licence code')],
      },
    ],
    describe: (r) => {
      const [dataset = {}] = r.datasets ?? [];
      const named = r.title ? r : dataset; // A few services have no name of their own.
      const title = named.title ?? 'Service without a name of its own';
      const addresses = r.endpoints ?? [];
      return {
        title,
        alternative: named.title_et,
        language: languageOf({ title, title_et: named.title_et }),
        detail: dataset.title,
        url: dataset.url,
        text: addresses.length > 0 ? addresses.slice(0, 2).join(' ') : 'The record gives no service address.',
      };
    },
  },
  informationHolders: {
    slug: 'information-holders',
    file: 'information-holders.json',
    title: 'Information holders',
    noun: 'information holders',
    summary: 'Organisations with a profile in the Estonian data portal.',
    guide: 'dataset-register',
    facets: [],
    describe: (r) => ({
      title: r.name,
      alternative: r.name_et,
      url: r.url,
      text: [
        plural(r.datasets ?? 0, 'dataset', 'datasets'),
        r.data_services && plural(r.data_services, 'data service', 'data services'),
        r.usage_stories && plural(r.usage_stories, 'usage story', 'usage stories'),
      ]
        .filter(Boolean)
        .join(', '),
    }),
  },
  usageStories: {
    slug: 'usage-stories',
    file: 'usage-stories.json',
    title: 'Usage stories',
    noun: 'usage stories',
    summary: 'Examples of data use collected by the Estonian data portal. They are not necessarily about AI.',
    guide: 'dataset-register',
    facets: [
      {
        name: 'publisher',
        label: 'Organisation',
        all: 'All organisations',
        values: (r) => [r.publisher ?? 'Not named'],
      },
    ],
    describe: (r) => ({
      title: r.title,
      alternative: r.title_et,
      url: r.url,
      text: shorten(r.description, 260),
    }),
  },
  aiUseCases: {
    slug: 'ai-use-cases',
    file: 'ai-use-cases.json',
    title: 'AI use cases',
    noun: 'records',
    summary:
      'Source records from three public registers. One project can appear several times, and the stage is the one recorded at the time.',
    guide: 'ai-use-cases',
    facets: [
      {
        name: 'register',
        label: 'Register',
        all: 'All registers',
        values: (r) => [USE_CASE_REGISTERS[r.register].label],
      },
      { name: 'area', label: 'Area', all: 'All areas', values: (r) => (r.area ? [r.area] : []) },
      { name: 'stage', label: 'Recorded stage', all: 'All stages', values: (r) => [r.register_status] },
      {
        name: 'organisation',
        label: 'Organisation',
        values: (r) => (r.organisation ? [r.organisation] : []),
      },
      { name: 'recorded', label: 'Record dated', values: (r) => [formatDate(r.status_as_of)] },
    ],
    describe: (r) => ({
      title: r.title,
      alternative: r.title_et,
      detail: USE_CASE_REGISTERS[r.register].label,
      url: r.project_url ?? USE_CASE_REGISTERS[r.register].url,
      text: [shorten(r.description, 260), r.note].filter(Boolean).join(' '),
    }),
  },
};

/** Builds the index of a register. Values of a facet are ordered by how often they occur. */
export function buildIndex(register, records) {
  const facets = register.facets.map(({ name, label, all, values }) => {
    const counts = new Map();
    for (const record of records)
      for (const value of values(record)) counts.set(value, (counts.get(value) ?? 0) + 1);
    const ordered = [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'en'));
    return {
      name,
      label,
      all,
      values: ordered.map(([value]) => value),
      counts: ordered.map(([, count]) => count),
    };
  });
  const positions = facets.map((facet) => new Map(facet.values.map((value, index) => [value, index])));

  const texts = records.map(register.describe);
  const titles = countBy(texts, ({ title }) => title);

  const rows = records
    .map((record, number) => {
      const { alternative = '', language = 'en', detail, url = '', text = '' } = texts[number];
      const isRepeated = detail && titles.get(texts[number].title) > 1;
      const title = isRepeated ? `${texts[number].title} (${detail})` : texts[number].title;
      const isExpected = register.baseUrl ? url.startsWith(register.baseUrl) : /^https?:\/\//.test(url);
      if (url && !isExpected) {
        throw new Error(`data/registers/${register.file}: "${title}" has the unexpected address ${url}`);
      }
      return [
        title,
        alternative,
        url.slice(register.baseUrl?.length),
        register.copyId ? record.id : '',
        text,
        language === 'en' ? '' : language,
        ...register.facets.map(({ values }, index) =>
          values(record).map((value) => positions[index].get(value)),
        ),
      ];
    })
    .sort((a, b) => a[0].localeCompare(b[0], 'en', { numeric: true }));

  return {
    baseUrl: register.baseUrl ?? '',
    noun: register.noun,
    copyId: Boolean(register.copyId),
    facets,
    rows,
  };
}
