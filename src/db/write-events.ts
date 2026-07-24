/**
 * Coordination instrumentation: per-write agent-identity events (Working memory).
 *
 * The Dec-2026 coordination checkpoint asks whether >15% of active repos show
 * >2 distinct agent identities writing to memory in a rolling 7-day window.
 * Nothing measured that. This records ONE lightweight, append-only event per
 * memory write — (agent_id, kind, written_at) — and counts distinct agent_id
 * over the window. It reuses the SAME agent identity concept as
 * dokoro_presence_ping / dokoro_file_claim (a stable agent_id string); it does
 * NOT introduce a second identity notion.
 *
 * written_at is server-assigned unixepoch seconds (single clock domain, same
 * convention as agent_presence v11 / file_claims v12). Recording is append-only
 * (an event, never a mutation of existing rows) and BEST-EFFORT: instrumentation
 * must never turn a successful memory write into a failure, so recordWriteEvent
 * swallows its own errors. Per-project only.
 */
import type Database from 'better-sqlite3';

/** Rolling window for the coordination checkpoint: 7 days, in seconds. */
export const WRITER_WINDOW_SECONDS = 7 * 24 * 60 * 60;

/** Stable fallback identity for writes that carry no agent_id (degrade safely). */
export const ANONYMOUS_AGENT = 'anonymous';

/**
 * Idempotent create of the append-only write_events table (+ indexes).
 * Mirrors migration v13; reused directly by that migration and by tests.
 */
export function ensureWriteEventsTable(sqlite: Database.Database): void {
  sqlite.prepare(`
    CREATE TABLE IF NOT EXISTS write_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      agent_id TEXT NOT NULL,
      kind TEXT NOT NULL,
      written_at INTEGER NOT NULL
    )
  `).run();
  sqlite.prepare('CREATE INDEX IF NOT EXISTS idx_write_events_written_at ON write_events(written_at)').run();
  sqlite.prepare('CREATE INDEX IF NOT EXISTS idx_write_events_agent ON write_events(agent_id)').run();
}

/**
 * Record one memory-write event, tagged with the writing agent's identity.
 * `kind` labels the source tool (e.g. 'shared_note', 'shared_block',
 * 'session_summary', 'session_log'). A missing/blank agent_id degrades to the
 * stable ANONYMOUS_AGENT rather than throwing. Best-effort: never throws — a
 * telemetry failure must not fail the underlying memory write.
 */
export function recordWriteEvent(
  sqlite: Database.Database,
  agentId: string | undefined | null,
  kind: string,
): void {
  try {
    const id = (agentId ?? '').trim() || ANONYMOUS_AGENT;
    sqlite
      .prepare(`INSERT INTO write_events (agent_id, kind, written_at) VALUES (?, ?, strftime('%s','now'))`)
      .run(id, kind);
  } catch {
    /* best-effort telemetry — never break the memory write */
  }
}

/**
 * Count DISTINCT agent identities that wrote to memory within the rolling
 * window (default 7 days) — the per-repo answer to the coordination checkpoint.
 * Uses server-clock seconds (single clock domain). Returns 0 if the table does
 * not exist yet.
 */
export function countActiveWriters(
  sqlite: Database.Database,
  windowSeconds: number = WRITER_WINDOW_SECONDS,
): number {
  try {
    const row = sqlite
      .prepare(
        `SELECT COUNT(DISTINCT agent_id) AS n FROM write_events
          WHERE written_at > strftime('%s','now') - ?`,
      )
      .get(windowSeconds) as { n: number };
    return row.n;
  } catch {
    return 0;
  }
}
