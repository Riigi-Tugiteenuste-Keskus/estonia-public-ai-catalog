import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readJson } from '../lib/files.js';
import { fromRoot } from '../lib/paths.js';

const NAME = /^(?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*$/;
const VERSION = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;

/**
 * The address of a package in the npm registry. A name or a version with a slash in it could spell the way
 * to another package, which would still look like the right address when compared as a text.
 */
function addressOf(name, version) {
  assert.match(name, NAME);
  assert.match(version, VERSION, name);
  return `https://registry.npmjs.org/${name}/-/${name.split('/').at(-1)}-${version}.tgz`;
}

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
    assert.equal(resolved, addressOf(name, version), name);
    assert.match(integrity, /^sha512-/, name);
  }
});

test('a name or a version that would lead to another package is refused', () => {
  assert.equal(
    addressOf('@scope/sample', '1.2.3-beta.1'),
    'https://registry.npmjs.org/@scope/sample/-/sample-1.2.3-beta.1.tgz',
  );
  for (const [name, version] of [
    ['fast-uri', '1/../../../evil/-/evil-1.0.0'],
    ['fast-uri', '1.0.0%2F..%2F..%2Fevil'],
    ['fast-uri', '1.0.0?file=evil'],
    ['../evil', '1.0.0'],
    ['fast-uri/../evil', '1.0.0'],
  ]) {
    assert.throws(() => addressOf(name, version), `${name} ${version}`);
  }
});
