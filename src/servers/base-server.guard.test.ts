/**
 * guardUninitialized keeps a project that never ran dokoro_init untouched:
 * guarded tools are refused, and the two unguarded tools run WITHOUT tracking,
 * because tracking opens the db and that lazily creates the store.
 */
import Database from 'better-sqlite3';
import { jest } from '@jest/globals';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import type { ToolDefinition } from '../tools/registry.js';

jest.mock('../db/index.js', () => ({
  getSqliteDb: () => {
    const test = (globalThis as { __TEST_DB__?: Database.Database }).__TEST_DB__;
    if (test) return test;
    throw new Error('test DB not set');
  },
  ensureVectorTables: () => {},
}));
jest.mock('../utils/render-output.js', () => ({
  renderOutput: (data: unknown) => JSON.stringify(data),
}));
jest.mock('../utils/color-setup.js', () => ({}));

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { guardUninitialized, UNGUARDED_TOOLS } = require('./base-server.js') as typeof import('./base-server.js');

const ok = async (): Promise<CallToolResult> => ({ content: [{ type: 'text', text: 'ok' }] });

describe('guardUninitialized', () => {
  let raw: jest.Mock<ToolDefinition['handler']>;
  let tracked: jest.Mock<ToolDefinition['handler']>;
  const toolNamed = (name: string): ToolDefinition => ({
    name, title: name, description: name, inputSchema: {}, handler: raw,
  });

  beforeEach(() => {
    raw = jest.fn(ok);
    tracked = jest.fn(ok);
  });

  it('refuses a guarded tool when the store is not initialized', async () => {
    const handler = guardUninitialized(toolNamed('dokoro_session_log'), tracked, async () => false);
    const result = await handler({});
    expect(result.isError).toBe(true);
    expect((result.content[0] as { text: string }).text).toContain('dokoro_init');
    expect(raw).not.toHaveBeenCalled();
    expect(tracked).not.toHaveBeenCalled();
  });

  it('runs an unguarded tool untracked when the store is not initialized', async () => {
    const handler = guardUninitialized(toolNamed('test_connection'), tracked, async () => false);
    await handler({});
    expect(raw).toHaveBeenCalledTimes(1);
    expect(tracked).not.toHaveBeenCalled();
  });

  it('runs the tracked handler when the store is initialized', async () => {
    const handler = guardUninitialized(toolNamed('dokoro_session_log'), tracked, async () => true);
    await handler({ entry: 'x' });
    expect(tracked).toHaveBeenCalledWith({ entry: 'x' });
    expect(raw).not.toHaveBeenCalled();
  });

  it('exempts exactly dokoro_init and test_connection', () => {
    expect([...UNGUARDED_TOOLS].sort()).toEqual(['dokoro_init', 'test_connection']);
  });
});
