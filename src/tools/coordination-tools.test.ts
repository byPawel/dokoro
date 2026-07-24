import Database from 'better-sqlite3';
import { jest } from '@jest/globals';

jest.mock('../db/index.js', () => ({
  getSqliteDb: () => { throw new Error('getSqliteDb should not be called in tests (use __TEST_DB__)'); },
}));

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { coordinationTools } = require('./coordination-tools.js') as typeof import('./coordination-tools.js');
import { ensureWriteEventsTable, recordWriteEvent, WRITER_WINDOW_SECONDS } from '../db/write-events.js';

function findTool(name: string) {
  const t = coordinationTools.find((x) => x.name === name);
  if (!t) throw new Error(`tool ${name} not found`);
  return t;
}
function jsonOf(res: { content?: Array<{ type: string; text?: string }> }): Record<string, unknown> {
  const last = res.content?.[res.content.length - 1];
  return last?.text ? JSON.parse(last.text) : {};
}

describe('coordination-tools: dokoro_active_writers', () => {
  let db: Database.Database;
  beforeEach(() => {
    db = new Database(':memory:');
    ensureWriteEventsTable(db);
    (globalThis as Record<string, unknown>).__TEST_DB__ = db;
  });
  afterEach(() => { db.close(); delete (globalThis as Record<string, unknown>).__TEST_DB__; });

  it('reports the distinct active-writer count for the default 7-day window', async () => {
    recordWriteEvent(db, 'claude-a', 'shared_note');
    recordWriteEvent(db, 'claude-b', 'shared_block');
    recordWriteEvent(db, 'claude-a', 'session_summary');
    const res = await findTool('dokoro_active_writers').handler({});
    expect(res.isError).toBeFalsy();
    expect(jsonOf(res)).toEqual({ active_writers: 2, window_days: 7 });
  });

  it('honours a custom window_days and excludes writes outside it', async () => {
    recordWriteEvent(db, 'claude-a', 'shared_note'); // in-window
    db.prepare(
      `INSERT INTO write_events (agent_id, kind, written_at)
       VALUES ('stale', 'shared_note', strftime('%s','now') - ?)`,
    ).run(WRITER_WINDOW_SECONDS + 86400); // ~8 days old
    const res = await findTool('dokoro_active_writers').handler({ window_days: 1 });
    expect(jsonOf(res)).toEqual({ active_writers: 1, window_days: 1 });
  });

  it('reports zero when no agent has written in the window', async () => {
    const res = await findTool('dokoro_active_writers').handler({});
    expect(res.isError).toBeFalsy();
    expect(jsonOf(res)).toEqual({ active_writers: 0, window_days: 7 });
  });
});
