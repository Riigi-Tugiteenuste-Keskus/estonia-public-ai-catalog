import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadTaxonomy } from '../lib/catalog.js';
import { readJson } from '../lib/files.js';
import { fromRoot } from '../lib/paths.js';
import { validateEntries } from '../lib/validate.js';
import { toEntry, toFile, toId } from '../site/assets/scripts/entry.js';
import { matchesTerms, normalize, toTerms } from '../site/assets/scripts/search.js';

test('search ignores case and diacritics, and needs every word', () => {
  const text = normalize('Bürokratt on id.ee, Riigi Infosüsteemi Amet');
  assert.ok(matchesTerms(text, toTerms('burokratt')));
  assert.ok(matchesTerms(text, toTerms('  AMET   Bürokratt ')));
  assert.ok(!matchesTerms(text, toTerms('bürokratt tallinn')));
  assert.ok(matchesTerms(text, toTerms('')));
});

test('identifiers come from names', () => {
  assert.equal(toId('Bürokratt on id.ee'), 'burokratt-on-id-ee');
  assert.equal(toId('Šokolaadi ž-test (2026)'), 'sokolaadi-z-test-2026');
  assert.ok(toId('word '.repeat(40)).length <= 60);
  assert.doesNotMatch(toId('word '.repeat(40)), /-$/);
});

test('an answered form becomes a valid entry', async () => {
  const entry = toEntry(
    {
      name: ' Sample  API ',
      name_et: 'Sample API',
      org: 'Example Board',
      kind: 'data',
      scope: 'state',
      status: 'documented',
      date: '',
      url: 'https://example.org/',
      description: 'Returns sample records for tests as JSON',
      evidence: 'The guide of 1 December 2026 describes the API',
      access: '',
      license: '',
      formats: 'JSON, CSV, JSON, ',
      endpoints: [{ type: '', url: '' }],
      sources: [
        { title: 'Example Board: guide', url: 'https://example.org/guide' },
        { title: '', url: '' },
      ],
    },
    '2026-12-14',
  );
  assert.deepEqual([entry.id, entry.name, entry.name_et], ['sample-api', 'Sample API', undefined]);
  assert.deepEqual([entry.date, entry.access, entry.license], [null, null, null]);
  assert.deepEqual([entry.formats, entry.endpoints], [['JSON', 'CSV'], []]);

  const problems = validateEntries(
    [{ section: 'data-portal', file: 'data/entries/data-portal/sample-api.json', text: toFile(entry) }],
    {
      schema: await readJson(fromRoot('schema', 'entry.schema.json')),
      taxonomy: await loadTaxonomy(),
      today: '2026-12-14',
    },
  );
  assert.deepEqual(problems, []);
});
