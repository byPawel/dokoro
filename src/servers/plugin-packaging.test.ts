/**
 * Drift guards for the Claude Code plugin in /plugin: it starts the published
 * package with `npx -y dokoro`, so its manifests, skills and hook must stay
 * consistent with the server this repo builds.
 */
import Database from 'better-sqlite3';
import { execFileSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { jest } from '@jest/globals';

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
jest.mock('./base-server.js', () => ({
  createDokoroServer: () => ({}),
  startServer: () => Promise.resolve(),
}));

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { unifiedTools } = require('./unified-server.js') as typeof import('./unified-server.js');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { DOKORO_VERSION } = require('../shared/constants.js') as typeof import('../shared/constants.js');

interface MarketplacePlugin { name: string; source: string; version: string }

const root = process.cwd();
const readJson = <T>(rel: string): T => JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8')) as T;

const pkg = readJson<{ version: string }>('package.json');
const pluginManifest = readJson<{ version: string }>('plugin/.claude-plugin/plugin.json');
const marketplace = readJson<{ plugins: MarketplacePlugin[] }>('.claude-plugin/marketplace.json');
const mcp = readJson<{ mcpServers: Record<string, unknown> }>('plugin/.mcp.json');
const hooksConfig = fs.readFileSync(path.join(root, 'plugin/hooks/hooks.json'), 'utf8');
const marketplaceEntry = marketplace.plugins.find((p) => p.name === 'dokoro');

const HOOK = path.join(root, 'plugin/hooks/session-start.sh');
const REMINDER = 'dokoro_get_current_focus';

function runHook(env: Record<string, string>): string {
  const base: NodeJS.ProcessEnv = { ...process.env };
  delete base.DOKORO_PATH;
  delete base.CLAUDE_PROJECT_DIR;
  return execFileSync('bash', [HOOK], { env: { ...base, ...env }, encoding: 'utf8' }).trim();
}

describe('claude code plugin packaging', () => {
  let tmp: string;

  beforeEach(() => {
    tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dokoro-plugin-'));
  });

  afterEach(() => {
    fs.rmSync(tmp, { recursive: true, force: true });
  });

  it('uses one version everywhere', () => {
    expect(pkg.version).toBe(DOKORO_VERSION);
    expect(pluginManifest.version).toBe(pkg.version);
    expect(marketplaceEntry?.version).toBe(pkg.version);
  });

  it('marketplace points at the plugin directory', () => {
    expect(marketplaceEntry?.source).toBe('./plugin');
  });

  it('starts the published package with npx', () => {
    expect(mcp.mcpServers.dokoro).toEqual({ command: 'npx', args: ['-y', 'dokoro'] });
  });

  it('skills only name tools the default server registers', () => {
    const known = new Set([
      ...unifiedTools.map((t) => t.name),
      // Optional LanceDB tools, loaded at runtime when Ollama is available.
      'search_universal', 'search_reindex', 'search_index_content', 'search_status',
    ]);
    const toolToken = /`((?:dokoro|search)_[a-z_]+|test_connection|list_recent_dokoros)`/g;
    const skillsDir = path.join(root, 'plugin/skills');
    const unknownToolsBySkill: Record<string, string[]> = {};
    const skills = fs.readdirSync(skillsDir);

    for (const skill of skills) {
      const text = fs.readFileSync(path.join(skillsDir, skill, 'SKILL.md'), 'utf8');
      const unknown = [...text.matchAll(toolToken)].map((m) => m[1]).filter((name) => !known.has(name));
      if (unknown.length) unknownToolsBySkill[skill] = [...new Set(unknown)];
    }

    expect(skills.length).toBeGreaterThan(0);
    expect(unknownToolsBySkill).toEqual({});
  });

  it('registers the session-start hook through the plugin root', () => {
    expect(hooksConfig).toContain('"SessionStart"');
    expect(hooksConfig).toContain('${CLAUDE_PLUGIN_ROOT}/hooks/session-start.sh');
  });

  it('hook is silent without an initialized store', () => {
    fs.mkdirSync(path.join(tmp, 'dokoro', '.dokoro', 'db'), { recursive: true });
    expect(runHook({ CLAUDE_PROJECT_DIR: tmp })).toBe('');
  });

  it('hook prints a reminder when current.md exists, including in a path with spaces', () => {
    const project = path.join(tmp, 'my project');
    fs.mkdirSync(path.join(project, 'dokoro'), { recursive: true });
    fs.writeFileSync(path.join(project, 'dokoro', 'current.md'), '');
    expect(runHook({ CLAUDE_PROJECT_DIR: project })).toContain(REMINDER);
  });

  it('hook honours DOKORO_PATH', () => {
    const empty = path.join(tmp, 'empty');
    const elsewhere = path.join(tmp, 'elsewhere');
    fs.mkdirSync(empty);
    fs.mkdirSync(elsewhere);
    fs.writeFileSync(path.join(elsewhere, 'current.md'), '');
    expect(runHook({ CLAUDE_PROJECT_DIR: empty, DOKORO_PATH: elsewhere })).toContain(REMINDER);
  });
});
