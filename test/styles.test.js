import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { fromRoot } from '../lib/paths.js';

const styles = await readFile(fromRoot('site', 'assets', 'styles.css'), 'utf8');
const colours = Object.fromEntries(
  [...styles.matchAll(/--([\w-]+): #([0-9a-f]{6});/g)].map(([, name, hex]) => [name, hex]),
);

/** Relative luminance as defined by WCAG. */
function luminance(hex) {
  const [red, green, blue] = hex
    .match(/../g)
    .map((pair) => Number.parseInt(pair, 16) / 255)
    .map((value) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrast(a, b) {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

const LIGHT = ['canvas', 'parchment', 'pearl'];
const DARK = ['dark-1', 'dark-2', 'dark-3', 'black'];

test('text has a contrast of at least 7 to 1 on every surface', () => {
  const pairs = [
    ...['ink', 'ink-soft', 'muted', 'blue'].map((text) => [text, LIGHT]),
    ...['on-dark', 'muted-on-dark', 'blue-on-dark'].map((text) => [text, DARK]),
    ['on-dark', ['blue', 'ink']],
  ];
  for (const [text, surfaces] of pairs) {
    for (const surface of surfaces) {
      const ratio = contrast(colours[text], colours[surface]);
      assert.ok(ratio >= 7, `${text} on ${surface} has a contrast of ${ratio.toFixed(2)}`);
    }
  }
});

test('a pale button has a border, so that it stands apart from the text around it', () => {
  for (const selector of ['.button--pearl', '.record__copy']) {
    const rules = [...styles.matchAll(new RegExp(`^\\${selector} \\{([^}]*)\\}`, 'gm'))];
    assert.match(rules.at(-1)[1], /border: 1px solid var\(--control-line\);/, selector);
  }
});

test('the focus and the borders of controls have a contrast of at least 3 to 1', () => {
  for (const [line, surfaces] of [
    ['blue-focus', LIGHT],
    ['blue-on-dark', DARK],
    ['control-line', LIGHT],
  ]) {
    for (const surface of surfaces) {
      const ratio = contrast(colours[line], colours[surface]);
      assert.ok(ratio >= 3, `${line} on ${surface} has a contrast of ${ratio.toFixed(2)}`);
    }
  }
});
