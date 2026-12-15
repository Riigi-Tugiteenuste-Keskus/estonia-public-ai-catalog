#!/usr/bin/env node
/**
 * Writes the Markdown lists in catalog/ and the generated blocks in README.md and docs/.
 *
 * Usage: npm run generate                               writes the files
 *        npm run generate -- --check                    fails when a file is out of date
 *        npm run generate -- --check --since=<commit>   fails only when the generated part of a file was
 *                                                       changed since that commit and is out of date now
 */
import { execFileSync } from 'node:child_process';
import { readdir, readFile, rm } from 'node:fs/promises';
import { formatProblem } from '../lib/annotations.js';
import { loadCatalog, loadRegisterCounts, loadReports } from '../lib/catalog.js';
import { writeText } from '../lib/files.js';
import { fillGeneratedBlocks, generatedPartOf, renderIndexPage, renderSectionPage } from '../lib/markdown.js';
import { fromRoot } from '../lib/paths.js';

const checkOnly = process.argv.includes('--check');
const since = process.argv.find((argument) => argument.startsWith('--since='))?.slice('--since='.length);
// Git would read a commit that begins with a hyphen as one of its own options.
if (since?.startsWith('-')) throw new Error(`"${since}" is not the name of a commit.`);

const context = {
  ...(await loadCatalog()),
  ...(await loadReports()),
  registerCounts: await loadRegisterCounts(),
};
const expected = new Map([['catalog/README.md', renderIndexPage(context)]]);

for (const section of Object.keys(context.taxonomy.sections)) {
  expected.set(`catalog/${section}.md`, renderSectionPage(section, context));
}

const guides = (await readdir(fromRoot('docs'))).filter((file) => file.endsWith('.md'));
for (const file of ['README.md', ...guides.map((guide) => `docs/${guide}`)]) {
  expected.set(file, fillGeneratedBlocks(await readFile(fromRoot(file), 'utf8'), context));
}

const current = new Map();
for (const file of expected.keys())
  current.set(file, await readFile(fromRoot(file), 'utf8').catch(() => null));
// Files that a computer adds on its own, such as .DS_Store, are left alone.
for (const file of await readdir(fromRoot('catalog'))) {
  if (!expected.has(`catalog/${file}`) && !file.startsWith('.')) expected.set(`catalog/${file}`, null);
}

const changed = [...expected].filter(([file, text]) => current.get(file) !== text).map(([file]) => file);

function textIn(commit, file) {
  try {
    return execFileSync('git', ['show', `${commit}:${file}`], {
      cwd: fromRoot(),
      encoding: 'utf8',
      stdio: 'pipe',
    });
  } catch {
    return null;
  }
}

function isIn(commit, file) {
  try {
    execFileSync('git', ['cat-file', '-e', `${commit}:${file}`], { cwd: fromRoot(), stdio: 'pipe' });
    return true;
  } catch {
    return false;
  }
}

/** A file that should not exist was changed when the commit does not have it. Of the others, the generated part counts. */
const wasEdited = (file) =>
  expected.get(file) === null
    ? !isIn(since, file)
    : generatedPartOf(file, textIn(since, file) ?? '') !== generatedPartOf(file, current.get(file) ?? '');

if (changed.length === 0) {
  console.log(`${expected.size} generated files are up to date.`);
} else if (!checkOnly) {
  for (const file of changed) {
    if (expected.get(file) === null) await rm(fromRoot(file), { recursive: true });
    else await writeText(fromRoot(file), expected.get(file));
  }
  console.log(`Updated ${changed.length} file(s): ${changed.join(', ')}`);
} else {
  const edited = since ? changed.filter(wasEdited) : changed;
  const report = (file, level, message) => console.error(formatProblem({ file, level, message }));
  for (const file of changed) {
    const isExtra = expected.get(file) === null;
    if (edited.includes(file)) {
      const problem = isExtra
        ? 'does not belong in a folder of generated lists'
        : 'is generated and out of date';
      report(file, 'error', `${problem}. Run "npm run generate".`);
    } else {
      const problem = isExtra ? 'is left over from an earlier list' : 'is out of date';
      report(file, 'warning', `${problem}. A maintainer runs "npm run generate".`);
    }
  }
  if (edited.length > 0) process.exitCode = 1;
}
