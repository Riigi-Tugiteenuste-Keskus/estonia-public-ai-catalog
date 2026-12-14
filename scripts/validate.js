#!/usr/bin/env node
/**
 * Checks every entry against the schema and the catalog rules.
 *
 * Usage: npm run validate
 */
import { formatProblem } from '../lib/annotations.js';
import { loadReports, loadTaxonomy, readEntryFiles } from '../lib/catalog.js';
import { readJson } from '../lib/files.js';
import { fromRoot } from '../lib/paths.js';
import { validateEntries, validateReferences } from '../lib/validate.js';

const [schema, taxonomy, files, reports] = await Promise.all([
  readJson(fromRoot('schema', 'entry.schema.json')),
  loadTaxonomy(),
  readEntryFiles(),
  loadReports(),
]);

const problems = validateEntries(files, { schema, taxonomy });
if (problems.length === 0) {
  const ids = new Set(files.map(({ text }) => JSON.parse(text).id));
  problems.push(...validateReferences(ids, reports));
}

for (const problem of problems) console.error(formatProblem(problem));

if (problems.length > 0) {
  console.error(`\n${problems.length} problem(s) in ${files.length} entries.`);
  process.exitCode = 1;
} else {
  console.log(`${files.length} entries are valid.`);
}
