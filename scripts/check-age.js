#!/usr/bin/env node
/**
 * Lists the entries that should be compared with their sources again, and fails when there are any.
 *
 * Usage: npm run check:age
 */
import { entriesToReview, REVIEW_AFTER_DAYS } from '../lib/age.js';
import { loadCatalog } from '../lib/catalog.js';
import { table } from '../lib/markdown.js';
import { publishReport } from '../lib/report.js';
import { todayInEstonia } from '../site/assets/scripts/entry.js';

const { entries } = await loadCatalog();
const due = entriesToReview(entries, todayInEstonia());

await publishReport(
  'Entries to review',
  due.length === 0
    ? `All active entries were compared with their sources in the last ${REVIEW_AFTER_DAYS} days.`
    : `${due.length} active entries were last compared with their sources more than ${REVIEW_AFTER_DAYS} days ago.\n\n${table(
        ['Entry', 'Checked', 'File'],
        due.map(({ name, checked, file }) => [name, checked, file]),
      )}`,
);
if (due.length > 0) process.exitCode = 1;
