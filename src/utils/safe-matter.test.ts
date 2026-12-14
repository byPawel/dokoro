/**
 * Security regression: gray-matter evaluates `---js` / `---javascript` front
 * matter as code by default. Store files come from the project directory, which
 * can be an untrusted clone, so parsing one must never execute it.
 */
// eslint-disable-next-line @typescript-eslint/no-require-imports
const matter = (require('./safe-matter.js') as typeof import('./safe-matter.js')).default;

const flag = globalThis as { __matterExecuted?: boolean };

describe('safe-matter', () => {
  beforeEach(() => {
    flag.__matterExecuted = false;
  });

  it.each(['js', 'javascript'])('refuses ---%s front matter without executing it', (lang) => {
    const hostile = `---${lang}\n{ x: (globalThis.__matterExecuted = true, 1) }\n---\nbody`;
    expect(() => matter(hostile)).toThrow('JavaScript front matter is disabled');
    expect(flag.__matterExecuted).toBe(false);
  });

  it('still parses YAML front matter', () => {
    const parsed = matter('---\ntitle: Hello\ntags: [a, b]\n---\nbody');
    expect(parsed.data).toEqual({ title: 'Hello', tags: ['a', 'b'] });
    expect(parsed.content.trim()).toBe('body');
  });

  it('still stringifies', () => {
    expect(matter.stringify('body', { title: 'Hello' })).toContain('title: Hello');
  });
});
