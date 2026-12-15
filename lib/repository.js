import { readFileSync } from 'node:fs';
import { fromRoot } from './paths.js';

const manifest = JSON.parse(readFileSync(fromRoot('package.json'), 'utf8'));

export const TITLE = 'Estonia Public AI Catalog';

export const VERSION = manifest.version;

/** Commit that the workflow builds from. Other builds may contain changes that are not in any commit. */
export const REVISION = process.env.GITHUB_SHA || null;

/** Address of the published site, always with a trailing slash. */
export const SITE_URL = (process.env.SITE_URL || manifest.homepage).replace(/\/*$/, '/');

export const REPOSITORY_URL = manifest.repository.url.replace(/^git\+/, '').replace(/\.git$/, '');

export const BRANCH = 'main';

const encodePath = (file) => file.split('/').map(encodeURIComponent).join('/');

export const viewUrl = (file) => `${REPOSITORY_URL}/blob/${BRANCH}/${encodePath(file)}`;

export const editUrl = (file) => `${REPOSITORY_URL}/edit/${BRANCH}/${encodePath(file)}`;

export function issueUrl(template, fields = {}) {
  const url = new URL(`${REPOSITORY_URL}/issues/new`);
  url.searchParams.set('template', `${template}.yml`);
  for (const [field, value] of Object.entries(fields)) url.searchParams.set(field, value);
  return url.href;
}
