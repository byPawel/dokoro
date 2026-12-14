import { createDefaultEsmPreset } from "ts-jest";

const esmPreset = createDefaultEsmPreset();

// Shared transform/resolution. ts-jest emits ESM syntax; whether jest EXECUTES a
// file as ESM or CJS is decided per project by `extensionsToTreatAsEsm`.
const shared = {
  ...esmPreset,
  moduleNameMapper: {
    "^(\\.{1,2}/.*)\\.js$": "$1",
    "^pkce-challenge$": "<rootDir>/src/__mocks__/pkce-challenge.ts"
  },
  transformIgnorePatterns: [
    "/node_modules/(?!eventsource)/"
  ],
  testPathIgnorePatterns: ["/node_modules/", "/dist/", "/\\.claude/"],
  // Keep jest-haste-map from crawling git worktrees under .claude/, which would
  // otherwise collide on duplicate manual mocks (pkce-challenge) and haste module
  // names (dokoro).
  modulePathIgnorePatterns: ["<rootDir>/\\.claude/"],
};

/**
 * Two projects because the codebase mixes module systems under one jest run:
 *  - `cjs` runs the .test.ts suites, which use the deferred `require('./x.js')`
 *    load pattern (CJS) — the bulk of the tests.
 *  - `esm` runs the .test.tsx TUI smoke tests. browse-ui pulls in ink@6 (pure
 *    ESM with a top-level await in yoga-layout's wasm loader) and db/index.ts
 *    (`import.meta.url`); both need native ESM, so this project treats the whole
 *    .ts/.tsx graph as ESM. Requires `--experimental-vm-modules` (set in the
 *    `test` npm script).
 *
 * The two projects MUST run in separate jest processes (`npm test` chains
 * `--selectProjects cjs` and `--selectProjects esm`). jest-resolve (29.x)
 * caches its "should this file load as ESM?" answer per file path and ignores
 * the asking project's extensionsToTreatAsEsm, so a worker that runs a cjs
 * suite and then an esm suite (or the reverse) reuses stale answers for any
 * shared file — e.g. utils/archive.ts loads as CJS and then fails with
 * ERR_REQUIRE_ESM on db/index.ts. A bare `npx jest` over both projects is
 * therefore order-dependent and can fail on CI while passing locally.
 *
 * NOTE: testMatch is narrower than jest's default — ONLY .test.ts and
 * .test.tsx files under src/ run. A .spec.ts, a __tests__/ file, a .test.js,
 * or a test outside src/ will be silently skipped; name new tests to the
 * co-located .test.ts(x) convention (site/compare-table.test.mjs runs via
 * the separate `test:site` script).
 *
 * @type {import('ts-jest').JestConfigWithTsJest}
 */
export default {
  projects: [
    {
      ...shared,
      displayName: "cjs",
      testMatch: ["<rootDir>/src/**/*.test.ts"],
      // The ESM preset defaults extensionsToTreatAsEsm to ['.ts','.tsx','.mts'].
      // Force it empty so every .ts here loads as CJS — these suites use the
      // deferred `require('./x.js')` load pattern, which needs a CJS module.
      extensionsToTreatAsEsm: [],
    },
    {
      ...shared,
      displayName: "esm",
      testMatch: ["<rootDir>/src/**/*.test.tsx"],
      extensionsToTreatAsEsm: [".ts", ".tsx"],
    },
  ],
};
