/**
 * BUG-21: workspace_dump upsert preserves enriched columns.
 *
 * We test the DB-level behaviour directly: the INSERT ... ON CONFLICT DO UPDATE
 * in the dump path must NOT overwrite embedding_id, embedding_model,
 * time_estimated_min, time_actual_min, or other enrichment columns when a doc
 * row already exists.
 */

import Database from 'better-sqlite3';
import { promises as fs } from 'fs';
import os from 'os';
import path from 'path';
import { jest } from '@jest/globals';

// Task 8 (2026-09-04-tower-phase-2 plan): dokoro_workspace_dump's session-file
// frontmatter gained summary/outcome/ticket keys, a flat `tags` list, and a
// prefix-free title. These mocks let us load the real tool module (rather
// than the mirrored SQL helper above) and run it against a temp DOKORO_PATH,
// same pattern as workspace-tools.claim-sweep.test.ts.
jest.mock('../db/index.js', () => ({
  getSqliteDb: () => { throw new Error('getSqliteDb should not be called in these tests'); },
}));
jest.mock('../utils/render-output.js', () => ({
  renderOutput: (data: unknown) => JSON.stringify(data),
}));
jest.mock('../utils/color-setup.js', () => ({}));
jest.mock('../services/embedding-service.js', () => ({
  EmbeddingService: class {
    async embed(): Promise<{ embedding: number[]; tokenCount: number }> {
      return { embedding: [1, 0, 0], tokenCount: 1 };
    }
  },
}));

// We exercise the SQL statement directly, mirroring what workspace-tools.ts does.
// This avoids the heavy file-system / workspace scaffolding required to invoke
// the full dokoro_workspace_dump handler.
function runDumpUpsert(
  db: Database.Database,
  docId: string,
  relPath: string,
  task: string,
  sessionContent: string,
  docType: string,
  status: string,
  now_iso: string
): void {
  db.prepare(`
    INSERT INTO docs (id, filepath, title, content, doc_type, status, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      filepath    = excluded.filepath,
      title       = excluded.title,
      content     = excluded.content,
      doc_type    = excluded.doc_type,
      status      = excluded.status,
      updated_at  = excluded.updated_at
  `).run(docId, relPath, task, sessionContent, docType, status, now_iso, now_iso);
}

describe('workspace_dump upsert (BUG-21)', () => {
  let db: Database.Database;

  beforeEach(() => {
    db = new Database(':memory:');
    db.prepare(`
      CREATE TABLE docs (
        id TEXT PRIMARY KEY,
        filepath TEXT UNIQUE NOT NULL,
        title TEXT NOT NULL,
        content TEXT,
        doc_type TEXT NOT NULL DEFAULT 'issue',
        status TEXT NOT NULL DEFAULT 'inbox',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        embedding_id TEXT,
        embedding_model TEXT,
        embedding_updated_at TEXT,
        time_estimated_min INTEGER,
        time_actual_min INTEGER,
        metadata_json TEXT,
        content_hash TEXT
      )
    `).run();
  });

  afterEach(() => db.close());

  it('preserves embedding_id and other enriched columns on re-dump', () => {
    const docId = 'test-session-doc';
    const now1 = '2026-01-01T10:00:00.000Z';

    // First dump — inserts the row
    runDumpUpsert(db, docId, 'daily/test.md', 'initial task', 'content v1', 'session', 'active', now1);

    // Simulate enrichment that happened after the first dump
    db.prepare(`
      UPDATE docs SET
        embedding_id = 'embed-abc',
        embedding_model = 'nomic-embed-text',
        time_estimated_min = 90
      WHERE id = ?
    `).run(docId);

    const before = db.prepare('SELECT * FROM docs WHERE id = ?').get(docId) as Record<string, unknown>;
    expect(before.embedding_id).toBe('embed-abc');

    // Second dump — should only overwrite dump-owned columns
    const now2 = '2026-01-01T11:00:00.000Z';
    runDumpUpsert(db, docId, 'daily/test.md', 'updated task', 'content v2', 'session', 'done', now2);

    const after = db.prepare('SELECT * FROM docs WHERE id = ?').get(docId) as Record<string, unknown>;

    // Dump-owned columns updated
    expect(after.content).toBe('content v2');
    expect(after.title).toBe('updated task');
    expect(after.status).toBe('done');
    expect(after.updated_at).toBe(now2);

    // Enriched columns untouched
    expect(after.embedding_id).toBe('embed-abc');
    expect(after.embedding_model).toBe('nomic-embed-text');
    expect(after.time_estimated_min).toBe(90);
  });

  it('inserts a new row if the doc does not yet exist', () => {
    const now = '2026-01-01T09:00:00.000Z';
    runDumpUpsert(db, 'brand-new-doc', 'daily/new.md', 'brand new task', 'body', 'session', 'active', now);

    const row = db.prepare('SELECT * FROM docs WHERE id = ?').get('brand-new-doc') as Record<string, unknown>;
    expect(row).toBeDefined();
    expect(row.content).toBe('body');
    expect(row.embedding_id).toBeNull();
  });
});

describe('dokoro_workspace_dump — session-file frontmatter (Task 8)', () => {
  type WorkspaceToolsModule = typeof import('./workspace-tools.js');
  type HeartbeatModule = typeof import('../utils/heartbeat-manager.js');

  interface FreshModules {
    workspaceTools: WorkspaceToolsModule['workspaceTools'];
    stopHeartbeat: HeartbeatModule['stopHeartbeat'];
  }

  let tmpDir: string;
  let mods: FreshModules;

  /** Load workspace-tools AND its heartbeat-manager from ONE isolated registry
   *  (same pattern as workspace-tools.claim-sweep.test.ts), so the heartbeat
   *  interval started by the claim handler can be stopped after the test. */
  function freshModules(): Promise<FreshModules> {
    return new Promise<FreshModules>((resolve) => {
      jest.isolateModules(() => {
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const wt = require('./workspace-tools.js') as WorkspaceToolsModule;
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const hb = require('../utils/heartbeat-manager.js') as HeartbeatModule;
        resolve({ workspaceTools: wt.workspaceTools, stopHeartbeat: hb.stopHeartbeat });
      });
    });
  }

  function tool(name: string): WorkspaceToolsModule['workspaceTools'][number] {
    const found = mods.workspaceTools.find((t) => t.name === name);
    if (!found) throw new Error(`${name} not found`);
    return found;
  }

  beforeEach(async () => {
    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'dokoro-dump-test-'));
    process.env['DOKORO_PATH'] = tmpDir;
    mods = await freshModules();
  });

  afterEach(async () => {
    mods.stopHeartbeat();
    delete process.env['DOKORO_PATH'];
    delete process.env['DOKORO_TICKET'];
    await fs.rm(tmpDir, { recursive: true, force: true });
  });

  it('writes summary/outcome/ticket/tags/scope keys and a prefix-free title', async () => {
    await tool('dokoro_workspace_claim').handler({ task: 'updated task' });
    const res = await tool('dokoro_workspace_dump').handler({ reason: 'wired up the new frontmatter', ticket: 'DVL-1' });
    expect((res as { isError?: boolean }).isError).toBeFalsy();

    const files = await fs.readdir(path.join(tmpDir, 'daily'));
    expect(files).toHaveLength(1);
    const written = await fs.readFile(path.join(tmpDir, 'daily', files[0]), 'utf-8');

    expect(written).toContain('type: session\n');
    expect(written).toContain('summary: "');
    expect(written).toMatch(/^outcome: /m);
    expect(written).toContain('ticket: "DVL-1"');
    expect(written).toMatch(/^tags: \[/m);
    expect(written).not.toContain('title: "Session:');
  });

  it('falls back to DOKORO_TICKET when no ticket input is given', async () => {
    process.env['DOKORO_TICKET'] = 'DVL-9';
    await tool('dokoro_workspace_claim').handler({ task: 'env ticket task' });
    await tool('dokoro_workspace_dump').handler({ reason: 'ticket via env' });

    const files = await fs.readdir(path.join(tmpDir, 'daily'));
    const written = await fs.readFile(path.join(tmpDir, 'daily', files[0]), 'utf-8');
    expect(written).toContain('ticket: "DVL-9"');
  });

  it('omits the ticket key when neither input nor env is set', async () => {
    await tool('dokoro_workspace_claim').handler({ task: 'no ticket task' });
    await tool('dokoro_workspace_dump').handler({ reason: 'no ticket here' });

    const files = await fs.readdir(path.join(tmpDir, 'daily'));
    const written = await fs.readFile(path.join(tmpDir, 'daily', files[0]), 'utf-8');
    expect(written).not.toMatch(/^ticket: /m);
  });
});
