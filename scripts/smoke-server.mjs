#!/usr/bin/env node
/**
 * End-to-end smoke test for a dokoro MCP server, run in a fresh empty project.
 *
 *   node scripts/smoke-server.mjs -- <command> [args...]
 *   node scripts/smoke-server.mjs -- node bin/dokoro.js        (local build)
 *   node scripts/smoke-server.mjs -- npx -y dokoro@0.4.1       (published package)
 *
 * Prints "SMOKE OK" and exits 0, or names the first failed check and exits 1.
 */
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

const TIMEOUT_MS = 60_000; // the first `npx` start downloads the package
const REQUIRED_TOOLS = [
  'dokoro_init',
  'dokoro_feedback_record', 'dokoro_feedback_query', 'dokoro_feedback_route',
  'dokoro_handoff_write', 'dokoro_handoff_inbox', 'dokoro_handoff_claim',
  'dokoro_active_writers',
];

const sep = process.argv.indexOf('--');
const [command, ...args] = sep === -1 ? [] : process.argv.slice(sep + 1);
if (!command) {
  console.error('usage: node scripts/smoke-server.mjs -- <command> [args...]');
  process.exit(2);
}
// Relative paths in the command refer to where the script was started, not the temp project.
const resolvedArgs = args.map((a) => (existsSync(a) ? path.resolve(a) : a));

const project = mkdtempSync(path.join(tmpdir(), 'dokoro-smoke-'));
const env = { ...process.env };
delete env.DOKORO_PATH;

const client = new Client({ name: 'dokoro-smoke', version: '0' });
const transport = new StdioClientTransport({ command, args: resolvedArgs, cwd: project, env, stderr: 'ignore' });

function check(condition, message) {
  if (!condition) throw new Error(message);
}
const textOf = (result) => (result.content ?? []).map((c) => c.text ?? '').join('\n');
const call = (name, input = {}) => client.callTool({ name, arguments: input });

async function run() {
  await client.connect(transport);

  const names = (await client.listTools()).tools.map((t) => t.name);
  const missing = REQUIRED_TOOLS.filter((n) => !names.includes(n));
  check(missing.length === 0, `tools/list is missing: ${missing.join(', ')}`);

  check(!(await call('test_connection')).isError, 'test_connection failed');

  const status = await call('dokoro_workspace_status');
  check(status.isError === true, 'dokoro_workspace_status should be refused before dokoro_init');
  check(textOf(status).includes('dokoro_init'), 'the refusal should tell the caller to run dokoro_init');

  check(!existsSync(path.join(project, 'dokoro')), 'a tool call created dokoro/ before dokoro_init');

  check(!(await call('dokoro_init', { projectPath: project })).isError, 'dokoro_init failed');
  check(existsSync(path.join(project, 'dokoro', 'current.md')), 'dokoro_init did not create dokoro/current.md');

  const inbox = await call('dokoro_handoff_inbox');
  check(!inbox.isError, `dokoro_handoff_inbox failed after init: ${textOf(inbox)}`);
}

const timer = setTimeout(() => {
  console.error(`SMOKE FAILED: timed out after ${TIMEOUT_MS / 1000}s`);
  process.exit(1);
}, TIMEOUT_MS);

let code = 0;
try {
  await run();
  console.log('SMOKE OK');
} catch (error) {
  console.error(`SMOKE FAILED: ${error.message}`);
  code = 1;
} finally {
  clearTimeout(timer);
  await client.close().catch(() => {});
  rmSync(project, { recursive: true, force: true });
}
process.exit(code);
