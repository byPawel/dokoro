/**
 * isStoreInitialized is the single definition of "this project has a dokoro
 * store": <dokoroPath>/current.md exists. A bare directory, or one holding only
 * lazily-created runtime data, does not count.
 */
import { promises as fs } from 'fs';
import os from 'os';
import path from 'path';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { isStoreInitialized } = require('./dokoro-utils.js') as typeof import('./dokoro-utils.js');

describe('isStoreInitialized', () => {
  let tmp: string;

  beforeEach(async () => {
    tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'dokoro-initialized-'));
  });

  afterEach(async () => {
    await fs.rm(tmp, { recursive: true, force: true });
  });

  it('is false for a missing directory', async () => {
    expect(await isStoreInitialized(path.join(tmp, 'dokoro'))).toBe(false);
  });

  it('is false for a directory holding only runtime data', async () => {
    await fs.mkdir(path.join(tmp, 'dokoro', '.dokoro', 'db'), { recursive: true });
    expect(await isStoreInitialized(path.join(tmp, 'dokoro'))).toBe(false);
  });

  it('is true once current.md exists', async () => {
    await fs.mkdir(path.join(tmp, 'dokoro'), { recursive: true });
    await fs.writeFile(path.join(tmp, 'dokoro', 'current.md'), '');
    expect(await isStoreInitialized(path.join(tmp, 'dokoro'))).toBe(true);
  });
});
