#!/usr/bin/env node
/**
 * Builds the site and serves it under the same path as GitHub Pages.
 *
 * Usage: npm start
 * PORT changes the port, 4173 by default.
 */
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import path from 'node:path';
import { pipeline } from 'node:stream';
import { createGzip } from 'node:zlib';
import { SITE_URL } from '../lib/repository.js';
import { buildSite, OUTPUT } from './build-site.js';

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

const base = new URL(SITE_URL).pathname;
const port = Number(process.env.PORT ?? 4173);

/** Finds the file for a request, or null. Addresses outside the output folder are rejected. */
async function findFile(pathname) {
  if (!pathname.startsWith(base)) return null;
  const file = path.join(OUTPUT, decodeAddress(pathname.slice(base.length)));
  if (file !== OUTPUT && !file.startsWith(OUTPUT + path.sep)) return null;
  const target = pathname.endsWith('/') ? path.join(file, 'index.html') : file;
  const info = await stat(target).catch(() => null);
  return info?.isFile() ? target : null;
}

/** Decodes %20 and the like. A malformed address is used as it is, and leads to the 404 page. */
function decodeAddress(address) {
  try {
    return decodeURIComponent(address);
  } catch {
    return address;
  }
}

const server = createServer(async (request, response) => {
  const { pathname } = new URL(request.url, 'http://localhost');
  if (pathname === '/') {
    response.writeHead(302, { location: base }).end();
    return;
  }
  const found = await findFile(pathname);
  const file = found ?? path.join(OUTPUT, '404.html');
  const headers = {
    'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream',
    'cache-control': 'no-store',
  };
  const compress = /\bgzip\b/.test(request.headers['accept-encoding'] ?? '') && !/\.(png|woff2)$/.test(file);
  if (compress) headers['content-encoding'] = 'gzip';
  response.writeHead(found ? 200 : 404, headers);
  const streams = [createReadStream(file), ...(compress ? [createGzip()] : []), response];
  pipeline(streams, () => {});
});

server.on('error', (error) => {
  if (error.code !== 'EADDRINUSE') throw error;
  console.error(`Port ${port} is in use. Choose another one, for example: PORT=${port + 1} npm start`);
  process.exitCode = 1;
});

console.log(`Built ${await buildSite()} pages.`);
server.listen(port, 'localhost', () => console.log(`http://localhost:${port}${base}`));
