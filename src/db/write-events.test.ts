import Database from 'better-sqlite3';
import {
  ensureWriteEventsTable,
  recordWriteEvent,
  countActiveWriters,
  WRITER_WINDOW_SECONDS,
  ANONYMOUS_AGENT,
} from './write-events.js';
import { runMigrations } from './migrations.js';

describe('write-events (coordination active-writer instrumentation)', () => {
  let db: Database.Database;

  beforeEach(() => {
    db = new Database(':memory:');
    ensureWriteEventsTable(db);
  });

  afterEach(() => {
    db.close();
  });

  it('counts two distinct agent identities in the window as 2', () => {
    recordWriteEvent(db, 'claude-a', 'shared_note');
    recordWriteEvent(db, 'claude-b', 'shared_block');
    expect(countActiveWriters(db)).toBe(2);
  });

  it('counts the same identity writing twice as 1', () => {
    recordWriteEvent(db, 'claude-a', 'shared_note');
    recordWriteEvent(db, 'claude-a', 'session_summary');
    expect(countActiveWriters(db)).toBe(1);
  });

  it('excludes a write older than the rolling window', () => {
    // In-window writer.
    recordWriteEvent(db, 'claude-a', 'shared_note');
    // A write one day past the 7-day window — server-clock seconds, single domain.
    db.prepare(
      `INSERT INTO write_events (agent_id, kind, written_at)
       VALUES ('stale-agent', 'shared_note', strftime('%s','now') - ?)`,
    ).run(WRITER_WINDOW_SECONDS + 86400);
    expect(countActiveWriters(db)).toBe(1);
  });

  it('degrades a missing/blank agent identity to a stable anonymous fallback', () => {
    recordWriteEvent(db, undefined, 'session_log');
    recordWriteEvent(db, '   ', 'session_log');
    const rows = db.prepare('SELECT DISTINCT agent_id FROM write_events').all() as Array<{ agent_id: string }>;
    expect(rows).toEqual([{ agent_id: ANONYMOUS_AGENT }]);
    // The anonymous fallback is ONE stable identity, not many.
    expect(countActiveWriters(db)).toBe(1);
  });

  it('honours a custom window argument', () => {
    db.prepare(
      `INSERT INTO write_events (agent_id, kind, written_at)
       VALUES ('claude-a', 'shared_note', strftime('%s','now') - 3600)`,
    ).run();
    // 2h window includes the 1h-old write; 30-min window excludes it.
    expect(countActiveWriters(db, 7200)).toBe(1);
    expect(countActiveWriters(db, 1800)).toBe(0);
  });

  it('recordWriteEvent is best-effort and never throws when the table is absent', () => {
    const bare = new Database(':memory:');
    try {
      expect(() => recordWriteEvent(bare, 'claude-a', 'shared_note')).not.toThrow();
      // countActiveWriters likewise degrades to 0 rather than throwing.
      expect(countActiveWriters(bare)).toBe(0);
    } finally {
      bare.close();
    }
  });

  it('migration v13 creates write_events on a fresh DB', () => {
    const fresh = new Database(':memory:');
    try {
      runMigrations(fresh);
      const table = fresh
        .prepare(`SELECT name FROM sqlite_master WHERE type='table' AND name='write_events'`)
        .get();
      expect(table).toBeDefined();
      // The capture path works end-to-end on a migrated DB.
      recordWriteEvent(fresh, 'claude-a', 'shared_note');
      expect(countActiveWriters(fresh)).toBe(1);
    } finally {
      fresh.close();
    }
  });
});
