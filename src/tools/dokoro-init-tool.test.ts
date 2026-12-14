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
});
