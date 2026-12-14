/**
 * Front-matter parsing for store files. Use this instead of importing
 * `gray-matter` directly.
 *
 * gray-matter evaluates `---js` / `---javascript` front matter as code by
 * default. Store files live in the project directory, which can be an
 * untrusted clone, so that engine is replaced with one that refuses.
 */
import grayMatter from 'gray-matter';

type Input = Parameters<typeof grayMatter>[0];
type Options = NonNullable<Parameters<typeof grayMatter>[1]>;

function refuseJavaScript(): never {
  throw new Error('JavaScript front matter is disabled');
}

function withSafeEngines(options?: Options): Options {
  return {
    ...options,
    // gray-matter aliases `js` to the `javascript` engine.
    engines: { ...options?.engines, javascript: { parse: refuseJavaScript, stringify: refuseJavaScript } },
  } as Options;
}

function matter(input: Input, options?: Options): ReturnType<typeof grayMatter> {
  return grayMatter(input, withSafeEngines(options));
}

matter.stringify = (
  file: Parameters<typeof grayMatter.stringify>[0],
  data: Parameters<typeof grayMatter.stringify>[1],
  options?: Options,
): string => grayMatter.stringify(file, data, withSafeEngines(options));

export default matter;
