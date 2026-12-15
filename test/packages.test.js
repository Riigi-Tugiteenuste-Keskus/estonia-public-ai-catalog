import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readJson } from '../lib/files.js';
import { fromRoot } from '../lib/paths.js';

// GitHub collapses the lock file in pull requests, so a replaced address would be easy to miss.
test('packages come from the npm registry under their own name and version', async () => {
  const { packages } = await readJson(fromRoot('package-lock.json'));
  const { '': project, ...installed } = packages;
  assert.ok(project.devDependencies);
  assert.equal(
    project.dependencies,
    undefined,
    'the site needs no packages, so every one is for development',
  );
  for (const [folder, { version, resolved, integrity, dev }] of Object.entries(installed)) {
    assert.ok(folder.startsWith('node_modules/') && dev === true, folder);
    const name = folder.split('node_modules/').at(-1);
    const file = `${name.split('/').at(-1)}-${version}.tgz`;
    assert.equal(resolved, `https://registry.npmjs.org/${name}/-/${file}`, name);
    assert.match(integrity, /^sha512-/, name);
  }
});
