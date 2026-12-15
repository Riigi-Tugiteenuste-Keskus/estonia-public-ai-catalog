#!/usr/bin/env node
/**
 * Builds the site and serves it to this computer, under the same path as GitHub Pages.
 * It is a preview for development. GitHub Pages serves the public site over HTTPS.
 *
 * Usage: npm start
 * PORT changes the port, 4173 by default.
 */
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { createServer } from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { SITE_URL } from '../lib/repository.js';
import { buildSite } from '../site/build.js';

const TYPES = {
  '.css': 'text/css; charset=utf-8',
  '.csv': 'text/csv; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.jsonl': 'application/jsonl; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.woff2': 'font/woff2',
  '.xml': 'application/xml; charset=utf-8',
};

/** Types that are compressed already. Browsers get everything else as gzip, like from GitHub Pages. */
const COMPRESSED = new Set(['.png', '.woff2']);

const HOST = 'localhost';
const ORIGIN = `http://${HOST}`;
const port = Number(process.env.PORT ?? 4173);
const base = new URL(SITE_URL).pathname;

/**
 * Reads every file of the built site. Requests are only compared with the addresses of these files and
 * never become file paths, so nothing outside the site can be requested.
 */
async function loadFiles(folder) {
  const files = [];
  for (const entry of await readdir(folder, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const file = path.join(entry.parentPath, entry.name);
    const extension = path.extname(file);
    const address = path.relative(folder, file).split(path.sep).join('/');
    const body = await readFile(file);
    const headers = {
      'content-type': TYPES[extension] ?? 'application/octet-stream',
      'cache-control': 'no-store',
    };
    files.push({
      address: base + address.replace(/(^|\/)index\.html$/, '$1'),
      plain: { headers, body },
      zipped: COMPRESSED.has(extension)
        ? null
        : { headers: { ...headers, 'content-encoding': 'gzip' }, body: gzipSync(body) },
    });
  }
  return files;
}

// The preview is built outside of the project, where a file sync service would add copies of the files.
const folder = await mkdtemp(path.join(os.tmpdir(), 'catalog-preview-'));
console.log(`Built ${await buildSite(folder)} pages.`);
const files = await loadFiles(folder);
await rm(folder, { recursive: true, force: true });
const notFound = files.find(({ address }) => address === `${base}404.html`);

/** Sends an answer that was prepared at the start, without its body to a HEAD request. */
function send(response, status, { headers, body }, withBody) {
  response.writeHead(status, headers);
  if (withBody) response.end(body);
  else response.end();
}

// A request only chooses among the prepared answers. Nothing that it carries is sent back, neither in a
// page nor in the address of a redirect.
const server = createServer((request, response) => {
  const pathname = URL.canParse(request.url, ORIGIN) ? new URL(request.url, ORIGIN).pathname : '';
  const folder = files.find(({ address }) => address === `${pathname}/`);
  if (pathname === '/' || folder) {
    response.writeHead(folder ? 301 : 302, { location: folder?.address ?? base }).end();
    return;
  }
  const file = files.find(({ address }) => address === pathname) ?? notFound;
  const status = file === notFound ? 404 : 200;
  const withBody = request.method !== 'HEAD';
  if (file.zipped && /\bgzip\b/.test(request.headers['accept-encoding'] ?? '')) {
    send(response, status, file.zipped, withBody);
  } else {
    send(response, status, file.plain, withBody);
  }
});

server.on('error', (error) => {
  if (error.code !== 'EADDRINUSE') throw error;
  console.error(`Port ${port} is in use. Choose another one, for example: PORT=${port + 1} npm start`);
  process.exitCode = 1;
});

server.listen(port, HOST, () => console.log(`http://${HOST}:${port}${base}`));
