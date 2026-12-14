/**
 * Regression test: a bare dokoro/ dir holding only runtime data (dokoro/.dokoro,
 * created lazily by the first tool call that opens the db) must NOT count as an
 * initialized store — dokoro_init used to report "Already Exists" and create
 * nothing, leaving the project without its structure.
 */
import { promises as fs } from 'fs';
import os from 'os';
import path from 'path';
import { jest } from '@jest/globals';

jest.mock('../utils/render-output.js', () => ({
  renderOutput: (data: unknown) => JSON.stringify(data),
}));

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { dokoroInitTool } = require('./dokoro-init-tool.js') as typeof import('./dokoro-init-tool.js');

async function exists(p: string): Promise<boolean> {
  return fs.access(p).then(() => true, () => false);
}

describe('dokoro_init', () => {
  let projectPath: string;

  beforeEach(async () => {
    projectPath = await fs.mkdtemp(path.join(os.tmpdir(), 'dokoro-init-'));
  });

  afterEach(async () => {
    await fs.rm(projectPath, { recursive: true, force: true });
  });

  it('initializes when dokoro/ holds only the lazily-created runtime data dir', async () => {
    await fs.mkdir(path.join(projectPath, 'dokoro', '.dokoro', 'db'), { recursive: true });

    await dokoroInitTool.handler({ projectPath, skipIfExists: true });

    expect(await exists(path.join(projectPath, 'dokoro', 'daily'))).toBe(true);
    expect(await exists(path.join(projectPath, 'dokoro', 'current.md'))).toBe(true);
  });

  it('skips an already-initialized store without touching its files', async () => {
    await dokoroInitTool.handler({ projectPath, skipIfExists: true });
    const currentPath = path.join(projectPath, 'dokoro', 'current.md');
    await fs.writeFile(currentPath, 'user content');

    await dokoroInitTool.handler({ projectPath, skipIfExists: true });

    expect(await fs.readFile(currentPath, 'utf8')).toBe('user content');
  });

  it('completes a legacy store that has data but no current.md, keeping the data', async () => {
    const note = path.join(projectPath, 'dokoro', 'daily', '2026-11-01-note.md');
    await fs.mkdir(path.dirname(note), { recursive: true });
    await fs.mkdir(path.join(projectPath, 'dokoro', '.dokoro', 'db'), { recursive: true });
    await fs.writeFile(note, 'old note');
    await fs.writeFile(path.join(projectPath, 'dokoro', 'README.md'), 'my readme');

    await dokoroInitTool.handler({ projectPath, skipIfExists: true });

    expect(await fs.readFile(note, 'utf8')).toBe('old note');
    expect(await fs.readFile(path.join(projectPath, 'dokoro', 'README.md'), 'utf8')).toBe('my readme');
    expect(await exists(path.join(projectPath, 'dokoro', 'current.md'))).toBe(true);
  });

  it('does not write through a symlink planted at current.md', async () => {
    const outside = path.join(projectPath, 'outside.txt');
    await fs.writeFile(outside, 'keep me');
    await fs.mkdir(path.join(projectPath, 'dokoro'), { recursive: true });
    await fs.symlink(path.join(projectPath, 'missing-target'), path.join(projectPath, 'dokoro', 'current.md'));
    await fs.symlink(outside, path.join(projectPath, 'dokoro', 'README.md'));

    await dokoroInitTool.handler({ projectPath, skipIfExists: true });

    expect(await fs.readFile(outside, 'utf8')).toBe('keep me');
    expect(await exists(path.join(projectPath, 'missing-target'))).toBe(false);
  });
});
