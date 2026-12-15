#!/usr/bin/env node
/**
 * Asks the MCP servers of the catalog for their names and tools, without signing in or calling a tool.
 *
 * Usage: npm run check:mcp   compares them with data/mcp-checks.json, and fails when something has changed
 *        npm run sync:mcp    records what they answer now, with the date of today
 */
import { loadCatalog, MCP_CHECKS } from '../lib/catalog.js';
import { readJson, writeJson } from '../lib/files.js';
import { table } from '../lib/markdown.js';
import { compareServers, mcpAddress } from '../lib/mcp.js';
import { fromRoot } from '../lib/paths.js';
import { publishReport } from '../lib/report.js';
import { todayInEstonia } from '../site/assets/scripts/entry.js';

const isUpdate = process.argv.includes('--update');

const recorded = await readJson(fromRoot(MCP_CHECKS));
const { entries } = await loadCatalog();
const servers = entries
  .filter((entry) => entry.kind === 'mcp' && mcpAddress(entry))
  .map((entry) => ({ id: entry.id, name: entry.name, url: mcpAddress(entry) }));

const results = await compareServers(servers, recorded, { today: todayInEstonia() });

if (isUpdate) {
  const records = results.filter(({ record }) => record).map(({ id, record }) => [id, record]);
  await writeJson(fromRoot(MCP_CHECKS), Object.fromEntries(records));
}

const failures = results.filter(({ isSilent, changes }) => isSilent || (changes.length > 0 && !isUpdate));
const answerOf = ({ state }) =>
  state?.result === 'sign-in' ? 'asks for a sign-in' : state ? Object.keys(state.tools).length : '';
const rows = results.map((result) => [
  result.name,
  answerOf(result),
  [...result.changes, ...result.notes].join('; ') || 'no change',
]);

await publishReport(
  'MCP servers',
  `${servers.length} servers: ${failures.length} need attention.\n\n${table(['Server', 'Tools:', 'Compared with the record'], rows)}`,
);
if (failures.length > 0) process.exitCode = 1;
