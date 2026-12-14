#!/usr/bin/env node
/**
 * Checks every entry against the schema and the catalog rules.
 *
 * Usage: npm run validate
 */
import { formatProblem } from '../lib/annotations.js';
import { validateRepository } from '../lib/validate.js';

const { count, problems } = await validateRepository();

for (const problem of problems) console.error(formatProblem(problem));

if (problems.length > 0) {
  console.error(`\n${problems.length} problem(s) in ${count} entries.`);
  process.exitCode = 1;
} else {
  console.log(`${count} entries are valid.`);
}
