#!/usr/bin/env node
/**
 * Builds the website into _site.
 *
 * Usage: npm run build
 * SITE_URL overrides the public address, which otherwise comes from "homepage" in package.json.
 */
import { SITE_URL } from '../lib/repository.js';
import { buildSite } from '../site/build.js';

console.log(`Built ${await buildSite()} pages in _site for ${SITE_URL}`);
