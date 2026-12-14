import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

export async function readJson(file) {
  return JSON.parse(await readFile(file, 'utf8'));
}

export async function writeText(file, text) {
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, text);
}

export async function writeJson(file, value) {
  await writeText(file, `${JSON.stringify(value, null, 2)}\n`);
}

/** JSON Lines: one record per line keeps diffs small in large registers. */
export async function readJsonLines(file) {
  const text = await readFile(file, 'utf8');
  return text
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line));
}

export async function writeJsonLines(file, records) {
  await writeText(file, `${records.map((record) => JSON.stringify(record)).join('\n')}\n`);
}
