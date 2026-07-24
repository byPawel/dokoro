/**
 * Coordination instrumentation read side (Working memory layer, multi-agent).
 *
 * dokoro_active_writers answers the Dec-2026 coordination checkpoint's per-repo
 * question: how many DISTINCT agent identities wrote to memory in a rolling
 * window (default 7 days). The write path (recordWriteEvent, src/db/write-events.ts)
 * stamps every memory write with the SAME agent identity concept used by
 * dokoro_presence_ping / dokoro_file_claim. Read-only, per-project only.
 */
import { z } from 'zod';
import type Database from 'better-sqlite3';
import { ToolDefinition } from './registry.js';
import { getSqliteDb } from '../db/index.js';
import { countActiveWriters, WRITER_WINDOW_SECONDS } from '../db/write-events.js';
import { DOKORO_PATH } from '../shared/dokoro-utils.js';
import * as path from 'node:path';

function getSqlite(): Database.Database {
  const projectPath = path.dirname(DOKORO_PATH);
  return getSqliteDb({ projectPath, dokoroFolder: path.basename(DOKORO_PATH) });
}
function db(): Database.Database {
  const existing = (globalThis as Record<string, unknown>).__TEST_DB__ as Database.Database | undefined;
  if (existing) return existing;
  return getSqlite();
}

const DAY_SECONDS = 24 * 60 * 60;

export const coordinationTools: ToolDefinition[] = [
  {
    name: 'dokoro_active_writers',
    title: 'Count distinct active memory writers',
    description:
      'Count the DISTINCT agent identities that wrote to memory in this project within a rolling window ' +
      '(default 7 days). Answers the coordination checkpoint "how many agents are actively writing here". ' +
      'Identity is the same agent_id concept as dokoro_presence_ping / dokoro_file_claim. Read-only, per-project only.',
    inputSchema: {
      window_days: z.number().positive().max(365).optional()
        .describe('Rolling window in days (default 7).'),
    },
    handler: async (args) => {
      try {
        const a = args as { window_days?: number };
        const windowSeconds = a.window_days ? Math.round(a.window_days * DAY_SECONDS) : WRITER_WINDOW_SECONDS;
        const windowDays = windowSeconds / DAY_SECONDS;
        const activeWriters = countActiveWriters(db(), windowSeconds);
        return {
          content: [
            { type: 'text' as const, text: `${activeWriters} distinct agent identit${activeWriters === 1 ? 'y' : 'ies'} wrote to memory in the last ${windowDays}d` },
            { type: 'text' as const, text: JSON.stringify({ active_writers: activeWriters, window_days: windowDays }) },
          ],
        };
      } catch (error: unknown) {
        const msg = error instanceof Error ? error.message : String(error);
        return { isError: true, content: [{ type: 'text' as const, text: `active_writers failed: ${msg}` }] };
      }
    },
  },
];
