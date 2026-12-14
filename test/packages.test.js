import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readJson } from '../lib/files.js';
import { fromRoot } from '../lib/paths.js';

// GitHub collapses the lock file in pull requests, so a replaced address would be easy to miss.
test('packages come from the npm registry under their own name', async () => {
  const { packages } = await readJson(fromRoot('package-lock.json'));
  const { '': project, ...installed } = packages;
  assert.ok(project.devDependencies);
  for (const [folder, { resolved, integrity }] of Object.entries(installed)) {
    const name = folder.split('node_modules/').at(-1);
    assert.ok(resolved?.startsWith(`https://registry.npmjs.org/${name}/-/`), `${name}: ${resolved}`);
    assert.match(integrity, /^sha512-/, name);
  }
});
