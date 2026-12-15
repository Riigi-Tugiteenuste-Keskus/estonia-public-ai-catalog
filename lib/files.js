import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

export async function readJson(file) {
  return JSON.parse(await readFile(file, 'utf8'));
}

export async function writeText(file, text) {
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, text);
}

/** Code points that are no characters. JSON allows them as they are, but editors show them as broken, so they are written as escapes. */
const NONCHARACTER = /[\uFDD0-\uFDEF\uFFFE\uFFFF]/g;

export const toJson = (value, indent) =>
  JSON.stringify(value, null, indent).replace(
    NONCHARACTER,
    (character) => `\\u${character.charCodeAt(0).toString(16)}`,
  );

export async function writeJson(file, value) {
  await writeText(file, `${toJson(value, 2)}\n`);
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
  await writeText(file, `${records.map((record) => toJson(record)).join('\n')}\n`);
}
