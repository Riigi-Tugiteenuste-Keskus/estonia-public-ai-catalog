#!/usr/bin/env node
/**
 * Refreshes the registers in data/registers from the public APIs of the Estonian data portal.
 *
 * Usage: npm run sync:portal
 */
import { readJson, writeJson, writeJsonLines } from '../lib/files.js';
import { fromRoot } from '../lib/paths.js';
import { fetchAllPages, fetchExportXml, fetchPortalJson } from '../lib/portal/api.js';
import { parseExport } from '../lib/portal/export-parser.js';
import {
  emptiedRegisters,
  linkServices,
  matchExport,
  toDataService,
  toDataset,
  toInformationHolder,
  toUsageStory,
} from '../lib/portal/registers.js';
import { sum } from '../lib/text.js';
import { todayInEstonia } from '../site/assets/scripts/entry.js';

const DATASET_SEARCH = '/api/v3/datasets/search';

/** Share of datasets that may lack a match in the export. It was 2% in December 2026. */
const MAX_UNMATCHED_SHARE = 0.1;

const register = (name) => fromRoot('data', 'registers', name);
const byId = (a, b) => (a.id < b.id ? -1 : 1);
const byName = (a, b) => (a.name ?? a.title ?? '').localeCompare(b.name ?? b.title ?? '', 'en') || byId(a, b);

const searchDatasets = (params, label) =>
  fetchAllPages(DATASET_SEARCH, {
    params: { lang: 'en', sortBy: 'title', sortOrder: 'ASC', ...params },
    pageSize: 75,
    idField: 'dct_identifier',
    onPage: (read, total) => console.log(`${label}: ${read} of ${total}`),
  });

const listAll = (name) =>
  fetchAllPages(`/api/${name}/search`, { params: { lang: 'et' }, pageSize: 50, idField: 'id' });

const idSet = (records) => new Set(records.map((record) => record.dct_identifier));

async function main() {
  const organisations = await readJson(fromRoot('data', 'organisations.json'));

  const counters = await fetchPortalJson('/api/statistics/counts');
  const searchRecords = await searchDatasets({ type: 'dataset' }, 'datasets');
  const hvdIds = idSet(await searchDatasets({ hvd: true }, 'high-value datasets'));
  const itsnapIds = idSet(await searchDatasets({ itsnap: true }, 'mobility datasets'));
  const services = await listAll('data-services');
  const holders = await listAll('information-holders');
  const stories = await listAll('usage-stories');

  console.log('export: downloading');
  const exportRecords = parseExport(await fetchExportXml());
  const { matches, counts: matched } = matchExport(searchRecords, exportRecords);
  if (matched.unmatched > searchRecords.length * MAX_UNMATCHED_SHARE) {
    throw new Error(`The export lacks ${matched.unmatched} datasets. The registers were left as they were.`);
  }
  const { links, serviceIds } = linkServices(services, searchRecords);

  const context = { organisations, hvdIds, itsnapIds, serviceIds, links };
  const datasets = searchRecords
    .map((record) => toDataset(record, matches.get(record.dct_identifier), context))
    .sort(byId);

  const records = {
    datasets: datasets.length,
    data_services: services.length,
    information_holders: holders.length,
    usage_stories: stories.length,
  };
  const { records: recordsBefore, portal_counters: countersBefore } = await readJson(
    register('snapshot.json'),
  );
  const before = {
    ...recordsBefore,
    hvd_datasets: countersBefore.hvd_datasets,
    itsnap_datasets: countersBefore.itsnap_datasets,
  };
  const now = { ...records, hvd_datasets: hvdIds.size, itsnap_datasets: itsnapIds.size };
  const emptied = emptiedRegisters(before, now);
  if (emptied.length > 0) {
    throw new Error(
      `The portal returned too few records of: ${emptied.join(', ')}. The registers were left as they were.`,
    );
  }

  await writeJsonLines(register('datasets.jsonl'), datasets);
  await writeJson(
    register('data-services.json'),
    services.map((r) => toDataService(r, context)).sort(byName),
  );
  await writeJson(
    register('information-holders.json'),
    holders.map((r) => toInformationHolder(r, context)).sort(byName),
  );
  await writeJson(register('usage-stories.json'), stories.map((r) => toUsageStory(r, context)).sort(byName));
  await writeJson(register('snapshot.json'), {
    source: 'https://andmed.eesti.ee/',
    taken: todayInEstonia(),
    records,
    portal_counters: Object.fromEntries(
      counters
        .filter(({ code }) => !code.endsWith('_CHANGES'))
        .map(({ code, count }) => [code.toLowerCase(), Number(count)]),
    ),
    export: {
      records: exportRecords.length,
      distributions: sum(exportRecords.map((record) => record.distributions.length)),
      ...matched,
    },
  });

  console.log(`matched with the export: ${JSON.stringify(matched)}`);
}

await main();
