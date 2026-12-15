#!/usr/bin/env node
/**
 * Asks the MCP servers of the catalog for their names and tools, without signing in or calling a tool.
 *
 * Usage: npm run check:mcp   compares them with data/mcp-checks.json, and fails when something has changed
 *        npm run sync:mcp    records what they answer now, with the date of today
 */
import { setTimeout as sleep } from 'node:timers/promises';
import { loadCatalog, MCP_CHECKS } from '../lib/catalog.js';
import { readJson, writeJson } from '../lib/files.js';
import { mcpAddress, table } from '../lib/markdown.js';
import { changesOf, inspectServer } from '../lib/mcp.js';
import { fromRoot } from '../lib/paths.js';
import { publishReport } from '../lib/report.js';
import { todayInEstonia } from '../site/assets/scripts/entry.js';

const ATTEMPTS = 3;
const PAUSE_MS = 5000;

const isUpdate = process.argv.includes('--update');

async function inspect(url) {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return { state: await inspectServer(url) };
    } catch (error) {
      if (attempt === ATTEMPTS) return { error: error.cause?.code ?? error.message };
      await sleep(PAUSE_MS * attempt);
    }
  }
}

const recorded = await readJson(fromRoot(MCP_CHECKS));
const { entries } = await loadCatalog();
const servers = entries
  .filter((entry) => entry.kind === 'mcp' && mcpAddress(entry))
  .sort((a, b) => (a.id < b.id ? -1 : 1));

const states = {};
const rows = [];
let failures = 0;
for (const { id, name, ...entry } of servers) {
  const url = mcpAddress(entry);
  const before = recorded[id]?.url === url ? recorded[id] : undefined;
  const { state, error } = await inspect(url);
  const changes = error ? [`does not answer: ${error}`] : changesOf(before, state);
  // A server that does not answer keeps its last record, and the report tells about it.
  states[id] = state ? { url, checked: todayInEstonia(), ...state } : before;
  if (error || (changes.length > 0 && !isUpdate)) failures += 1;
  const tools = state?.tools ? Object.keys(state.tools).length : '';
  rows.push([
    name,
    state?.result === 'sign-in' ? 'asks for a sign-in' : tools,
    changes.join('; ') || 'no change',
  ]);
}

if (isUpdate) await writeJson(fromRoot(MCP_CHECKS), states);

await publishReport(
  'MCP servers',
  `${servers.length} servers: ${failures} need attention.\n\n${table(['Server', 'Tools:', 'Compared with the record'], rows)}`,
);
if (failures > 0) process.exitCode = 1;
