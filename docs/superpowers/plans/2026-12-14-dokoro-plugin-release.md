# Dokoro Claude Code Plugin Release Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship dokoro 0.4.1 so that the Claude Code plugin in `plugin/` works for a user who installs it from the marketplace, in any project, with no manual setup.

**Architecture:** The plugin is thin: `plugin/.mcp.json` starts the published npm package with `npx -y dokoro`, and skills, commands and one hook sit on top. The plugin therefore only works as well as the published package, so this plan (1) pins the plugin to the server with drift tests, (2) stops the server from creating a store in projects that never ran `dokoro_init`, (3) proves the packed tarball end to end before publishing, and (4) releases.

**Tech Stack:** TypeScript (strict, ESM, `.js` import extensions), Jest (`cjs` project, `src/**/*.test.ts` only), MCP TypeScript SDK 1.29.0, bash (hook), npm.

**Spec:** No separate spec. Requirements come from `plugin/README.md` and the decisions listed under Global Constraints. Read `plugin/README.md` before starting.

## Starting state (already in the working tree, uncommitted)

- `plugin/` (manifest, `.mcp.json`, `hooks/`, four skills, README) and `.claude-plugin/marketplace.json`.
- `src/servers/unified-server.ts` registers `feedbackTools`, `handoffTools`, `coordinationTools`; covered in `src/servers/unified-server.test.ts`.
- `src/tools/dokoro-init-tool.ts` treats a store as initialized only when `<project>/dokoro/current.md` exists; covered in `src/tools/dokoro-init-tool.test.ts`.
- Version `0.4.1` in `package.json`, `package-lock.json`, `src/shared/constants.ts` and both plugin manifests; split `test:cjs` / `test:esm` scripts.
- npm `latest` is `0.4.0`.

## Global Constraints

- Node.js >= 22.
- The plugin starts the server with exactly `npx -y dokoro` (no pinned version, no bundled code).
- One version everywhere: `package.json` `version`, `DOKORO_VERSION` in `src/shared/constants.ts`, `plugin/.claude-plugin/plugin.json` `version`, and the plugin entry `version` in `.claude-plugin/marketplace.json`. For this release: `0.4.1` (npm already has a `0.4.0`, published before this work, without the unified-server tools or the init fix).
- A store is "initialized" if and only if `<DOKORO_PATH>/current.md` exists. One function decides this; nothing else re-implements the check.
- A project that never ran `dokoro_init` must stay untouched: no tool call may create `dokoro/` there, except `dokoro_init` itself.
- Tools return `{ isError: true, content: [...] }` on failure; they never throw across the MCP boundary.
- Tests live next to source as `src/**/*.test.ts`; anything else is silently skipped by jest.
- Run a single test file with `NODE_OPTIONS=--experimental-vm-modules npx jest --selectProjects cjs --testPathPattern '<path>'`.
- Commits use the GitHub noreply email. No `npm publish`, `git push` or tag push without the user's explicit go-ahead in that session.
- Touch only what a task names. No new abstractions.

## Review Focus

1. **A store that was used without ever running `dokoro_init`** (created lazily by 0.3.x, so it has data but no `current.md`). After Task 2 every tool refuses it. Expected: the refusal says to run `dokoro_init`, and running it keeps all existing data. Pinned by the "legacy store" test in Task 2.
2. **`DOKORO_PATH` set in the environment.** Expected: hook, guard and init all look at that path, not `<cwd>/dokoro`. Pinned in Task 1 (hook) and Task 2 (`isStoreInitialized` takes the path).
3. **A skill names a tool the default server does not have.** Expected: caught by a test, not by a user. Pinned in Task 1.
4. **The published tarball differs from the working tree** (missing `dist` file, stale build). Expected: caught before publish. Pinned by Task 3, which runs the smoke test against the packed tarball, not the repo.
5. **Project path containing spaces.** Expected: the hook still finds the store. Pinned in Task 1.

---

### Task 0: Commit the work already in the tree

The later tasks build on these files, so they go in first, unchanged.

**Files:** those listed under Starting state. No edits.

- [ ] **Step 1: Confirm the branch, then commit the existing work in four commits**

Run: `git status --short && git branch --show-current`
Expected: branch `feat/session-file-format`; only the files listed under Starting state plus this plan are changed.

```bash
git add src/servers/unified-server.ts src/servers/unified-server.test.ts
git commit -m "feat(unified): register feedback, handoff and coordination tools"
git add src/tools/dokoro-init-tool.ts src/tools/dokoro-init-tool.test.ts
git commit -m "fix(init): detect an initialized store by current.md, not the bare directory"
git add plugin .claude-plugin README.md CLAUDE.md AGENTS.md
git commit -m "feat(plugin): Claude Code plugin and marketplace manifest"
git add jest.config.js package.json package-lock.json src/shared/constants.ts
git commit -m "chore(release): 0.4.1"
```

- [ ] **Step 2: Gate**

Run: `npm run build && npm run lint && npm test`
Expected: all pass (61 + 1 suites at the time of writing).

---

### Task 1: Drift tests for the plugin

Guards that the plugin files stay consistent with the server they start. No production code changes are expected; if a test fails, fix the plugin file it points at.

**Files:**
- Create: `src/servers/plugin-packaging.test.ts`
- Read only: `plugin/.claude-plugin/plugin.json`, `.claude-plugin/marketplace.json`, `plugin/.mcp.json`, `plugin/hooks/hooks.json`, `plugin/hooks/session-start.sh`, `plugin/skills/*/SKILL.md`

**Interfaces:**
- Consumes: `unifiedTools` from `src/servers/unified-server.ts`; `DOKORO_VERSION` from `src/shared/constants.ts`.
- Produces: nothing other tasks use.

- [ ] **Step 1: Write the tests**

Copy the three `jest.mock` blocks and the `require` pattern from `src/servers/unified-server.test.ts` (db, render-output, color-setup, base-server) so importing `unified-server.js` does not start a server. Resolve files from `process.cwd()` (jest runs at the repo root). Tests, in one `describe('claude code plugin packaging')`:

```ts
it('uses one version everywhere', () => {
  expect(pkg.version).toBe(DOKORO_VERSION);
  expect(pluginManifest.version).toBe(pkg.version);
  expect(marketplace.plugins.find((p) => p.name === 'dokoro').version).toBe(pkg.version);
});

it('marketplace points at the plugin directory', () => {
  expect(marketplace.plugins.find((p) => p.name === 'dokoro').source).toBe('./plugin');
});

it('starts the published package with npx', () => {
  expect(mcp.mcpServers.dokoro).toEqual({ command: 'npx', args: ['-y', 'dokoro'] });
});

it('skills only name tools the default server registers', () => {
  // every backticked token matching /^(dokoro_[a-z_]+|search_[a-z_]+|test_connection|list_recent_dokoros)$/
  // in plugin/skills/*/SKILL.md must be in:
  const known = new Set([
    ...unifiedTools.map((t) => t.name),
    'search_universal', 'search_reindex', 'search_index_content', 'search_status', // optional LanceDB tools
  ]);
  expect(unknownToolsBySkill).toEqual({});
});

it('hook is silent without an initialized store', () => {
  // tmp dir containing only dokoro/.dokoro/db
  expect(runHook({ CLAUDE_PROJECT_DIR: tmp })).toBe('');
});

it('hook prints a reminder when current.md exists, including in a path with spaces', () => {
  // tmp dir named "my project" containing dokoro/current.md
  expect(runHook({ CLAUDE_PROJECT_DIR: tmpWithSpace })).toContain('dokoro_get_current_focus');
});

it('hook honours DOKORO_PATH', () => {
  // store at <tmp>/elsewhere/current.md, CLAUDE_PROJECT_DIR pointing at an empty dir
  expect(runHook({ CLAUDE_PROJECT_DIR: emptyTmp, DOKORO_PATH: elsewhere })).toContain('dokoro_get_current_focus');
});
```

`runHook(env)` runs `bash plugin/hooks/session-start.sh` with `execFileSync`, an environment built from `process.env` with `DOKORO_PATH` and `CLAUDE_PROJECT_DIR` removed and then `env` applied, and returns trimmed stdout. Also assert `plugin/hooks/hooks.json` has a `SessionStart` entry whose command contains `${CLAUDE_PLUGIN_ROOT}/hooks/session-start.sh`.

- [ ] **Step 2: Run them**

Run: `NODE_OPTIONS=--experimental-vm-modules npx jest --selectProjects cjs --testPathPattern 'src/servers/plugin-packaging.test.ts'`
Expected: PASS. A failure here is a real inconsistency in a plugin file: fix that file, not the test.

- [ ] **Step 3: Prove the drift test can fail**

Temporarily add `` `dokoro_does_not_exist` `` to `plugin/skills/recall/SKILL.md`, run the test, confirm the skills test FAILS naming `recall` and `dokoro_does_not_exist`, then revert the edit and confirm PASS.

- [ ] **Step 4: Commit**

```bash
git add src/servers/plugin-packaging.test.ts
git commit -m "test(plugin): guard version sync, tool references and session-start hook"
```

---

### Task 2: Refuse tool calls in an uninitialized project

Today the first tool call in any project lazily creates `dokoro/.dokoro/db`, even for read-only tools. With the plugin enabled globally that litters every project. After this task only `dokoro_init` creates anything.

**Files:**
- Modify: `src/shared/dokoro-utils.ts` (add `isStoreInitialized`)
- Modify: `src/tools/dokoro-init-tool.ts` (use `isStoreInitialized` in place of its inline `fs.access` on `current.md`)
- Modify: `src/servers/base-server.ts` (replace `isDokoroInitialized`, add and apply `guardUninitialized`)
- Create: `src/shared/dokoro-utils.initialized.test.ts`
- Create: `src/servers/base-server.guard.test.ts`
- Create: `scripts/smoke-server.mjs`
- Modify: `package.json` (add script `"smoke": "node scripts/smoke-server.mjs -- node bin/dokoro.js"`)
- Modify: `README.md` Quick start paragraph and `plugin/README.md` "Where data lives" (state that tools refuse until `dokoro_init` has run; remove the sentence about the empty `dokoro/.dokoro` folder)

**Interfaces:**
- Produces, in `src/shared/dokoro-utils.ts`:
  `export async function isStoreInitialized(dokoroPath: string = DOKORO_PATH): Promise<boolean>` — true if and only if `<dokoroPath>/current.md` exists.
- Produces, in `src/servers/base-server.ts`:
  `export const UNGUARDED_TOOLS: ReadonlySet<string>` containing exactly `'dokoro_init'` and `'test_connection'`.
  `export function guardUninitialized(tool: ToolDefinition, tracked: ToolDefinition['handler'], isInitialized: () => Promise<boolean> = isStoreInitialized): ToolDefinition['handler']`
- Produces: `scripts/smoke-server.mjs`, invoked as `node scripts/smoke-server.mjs -- <command> [args...]`; exit code 0 and a final line `SMOKE OK` on success. Task 3 and Task 4 run it against other commands.

- [ ] **Step 1: Write the failing unit tests**

`src/shared/dokoro-utils.initialized.test.ts`, each case in its own `mkdtemp` dir:

```ts
it('is false for a missing directory', async () => {
  expect(await isStoreInitialized(path.join(tmp, 'dokoro'))).toBe(false);
});
it('is false for a directory holding only runtime data', async () => {
  // mkdir -p <tmp>/dokoro/.dokoro/db
  expect(await isStoreInitialized(path.join(tmp, 'dokoro'))).toBe(false);
});
it('is true once current.md exists', async () => {
  expect(await isStoreInitialized(path.join(tmp, 'dokoro'))).toBe(true);
});
```

`src/servers/base-server.guard.test.ts` (mock `../db/index.js`, `../utils/render-output.js`, `../utils/color-setup.js` as `unified-server.test.ts` does). `raw` and `tracked` are `jest.fn()` handlers returning `{ content: [{ type: 'text', text: 'ok' }] }`; `tool` is `{ name, handler: raw, ... }`:

```ts
it('refuses a guarded tool when the store is not initialized', async () => {
  const handler = guardUninitialized(toolNamed('dokoro_session_log'), tracked, async () => false);
  const result = await handler({});
  expect(result.isError).toBe(true);
  expect(result.content[0].text).toContain('dokoro_init');
  expect(raw).not.toHaveBeenCalled();
  expect(tracked).not.toHaveBeenCalled();
});
it('runs an unguarded tool untracked when the store is not initialized', async () => {
  const handler = guardUninitialized(toolNamed('test_connection'), tracked, async () => false);
  await handler({});
  expect(raw).toHaveBeenCalledTimes(1);
  expect(tracked).not.toHaveBeenCalled(); // tracking opens the db, which would create the store
});
it('runs the tracked handler when the store is initialized', async () => {
  const handler = guardUninitialized(toolNamed('dokoro_session_log'), tracked, async () => true);
  await handler({ entry: 'x' });
  expect(tracked).toHaveBeenCalledWith({ entry: 'x' });
  expect(raw).not.toHaveBeenCalled();
});
it('exempts exactly dokoro_init and test_connection', () => {
  expect([...UNGUARDED_TOOLS].sort()).toEqual(['dokoro_init', 'test_connection']);
});
```

Add to `src/tools/dokoro-init-tool.test.ts` (Review Focus 1, legacy store):

```ts
it('completes a legacy store that has data but no current.md, keeping the data', async () => {
  // <tmp>/dokoro/daily/2026-11-01-note.md = 'old note', <tmp>/dokoro/.dokoro/db/ exists
  await dokoroInitTool.handler({ projectPath, skipIfExists: true });
  expect(await fs.readFile(path.join(projectPath, 'dokoro', 'daily', '2026-11-01-note.md'), 'utf8')).toBe('old note');
  expect(await exists(path.join(projectPath, 'dokoro', 'current.md'))).toBe(true);
});
```

- [ ] **Step 2: Run them to verify they fail**

Run the three test files with the single-file command from Global Constraints.
Expected: the two new files FAIL to compile (`isStoreInitialized` and `guardUninitialized` are not exported); the legacy-store test PASSES already (it documents existing behaviour and must keep passing).

- [ ] **Step 3: Implement**

- `isStoreInitialized` in `src/shared/dokoro-utils.ts` as specified above.
- `dokoro-init-tool.ts`: replace the inline `fs.access(path.join(dokoroPath, 'current.md'))` try/catch with `isStoreInitialized(dokoroPath)`. Behaviour unchanged.
- `base-server.ts`: delete `isDokoroInitialized` and use `isStoreInitialized()` for the startup message. Add `UNGUARDED_TOOLS` and `guardUninitialized`. The returned handler checks `isInitialized()` on every call (a store can be initialized mid-session): initialized → `tracked(args)`; not initialized and `tool.name` in `UNGUARDED_TOOLS` → `tool.handler(args)`; otherwise return

```ts
{ isError: true, content: [{ type: 'text', text: 'Dokoro is not initialized in this project. Run the dokoro_init tool (in Claude Code: /dokoro:init) to create the store, then retry.' }] }
```

- In `startServer`, build each registered tool as `{ ...tool, handler: guardUninitialized(tool, withToolTracking(tool.name, tool.handler)) }`.

- [ ] **Step 4: Run the unit tests to verify they pass**

Same three files. Expected: PASS.

- [ ] **Step 5: Write the smoke script**

`scripts/smoke-server.mjs`: plain ESM, uses `Client` and `StdioClientTransport` from `@modelcontextprotocol/sdk`. Everything after `--` is the command to launch. It creates a `mkdtemp` project dir, launches the command with that dir as `cwd` and with `DOKORO_PATH` removed from the environment, then checks in order, exiting 1 with a one-line message naming the first failed check:

1. `tools/list` includes `dokoro_init`, `dokoro_feedback_record`, `dokoro_feedback_query`, `dokoro_feedback_route`, `dokoro_handoff_write`, `dokoro_handoff_inbox`, `dokoro_handoff_claim`, `dokoro_active_writers`.
2. `test_connection` succeeds (no `isError`).
3. `dokoro_workspace_status` returns `isError: true` with text containing `dokoro_init`.
4. `<tmp>/dokoro` does not exist.
5. `dokoro_init` with `{ projectPath: <tmp> }` succeeds and `<tmp>/dokoro/current.md` exists.
6. `dokoro_handoff_inbox` succeeds.

On success print `SMOKE OK`, close the client, remove the temp dir, exit 0. Apply a 60 second overall timeout (first `npx` start downloads the package).

- [ ] **Step 6: Run the smoke script against the local build**

Run: `npm run build && npm run smoke`
Expected: last line `SMOKE OK`, exit code 0.

- [ ] **Step 7: Update the two READMEs, then run the full gate**

Run: `npm run build && npm run lint && npm test`
Expected: build and lint clean; all jest suites pass in both `cjs` and `esm` projects.

- [ ] **Step 8: Commit**

```bash
git add src/shared/dokoro-utils.ts src/shared/dokoro-utils.initialized.test.ts \
  src/servers/base-server.ts src/servers/base-server.guard.test.ts \
  src/tools/dokoro-init-tool.ts src/tools/dokoro-init-tool.test.ts \
  scripts/smoke-server.mjs package.json README.md plugin/README.md
git commit -m "feat(server): refuse tool calls until the store is initialized"
```

---

### Task 3: Prove the packed tarball

The plugin runs what npm serves, so test the tarball, not the repo.

**Files:**
- Modify: `.github/workflows/main.yml` (add one step after the test step: `npm run smoke`)

**Interfaces:**
- Consumes: `scripts/smoke-server.mjs` from Task 2.

- [ ] **Step 1: Validate the manifests**

Run: `claude plugin validate ./plugin && claude plugin validate .`
Expected: `✔ Validation passed` twice. The missing-icon notice is acceptable (it only matters for a plugin directory submission, which is out of scope).

- [ ] **Step 2: Smoke-test the packed tarball**

```bash
npm pack                                   # runs prepack (build), writes dokoro-0.4.1.tgz
T=$(mktemp -d) && (cd "$T" && npm init -y >/dev/null && npm install "$OLDPWD/dokoro-0.4.1.tgz")
node scripts/smoke-server.mjs -- node "$T/node_modules/dokoro/bin/dokoro.js"
rm -f dokoro-0.4.1.tgz
```

Expected: `SMOKE OK`. A failure here that does not reproduce with `npm run smoke` means a file is missing from the package `files` list: fix `package.json` `files`, not the script.

- [ ] **Step 3: Add `npm run smoke` to CI and commit**

```bash
git add .github/workflows/main.yml
git commit -m "ci: run the server smoke test"
```

---

### Task 4: Release 0.4.1 and verify the installed plugin

Every outward step here needs the user's explicit go-ahead in the session. Stop and ask before Step 2.

**Files:** none.

- [ ] **Step 1: Final gate on the release commit**

Run: `npm run build && npm run lint && npm test && npm run smoke`
Expected: all pass. Paste the output summary into the release notes for the user.

- [ ] **Step 2: Merge, tag, publish (user-approved)**

Open a PR from `feat/session-file-format` to `main`. After merge, publish a GitHub release tagged `v0.4.1` on `main`: the `publish` job in `.github/workflows/main.yml` runs `npm publish --provenance` on a published release, so do not run `npm publish` by hand. If the user prefers to do this themselves, hand them the PR link and wait.

- [ ] **Step 3: Verify the published package**

Run: `npm view dokoro version` → expected `0.4.1`.
Run: `node scripts/smoke-server.mjs -- npx -y dokoro@0.4.1` → expected `SMOKE OK`.

- [ ] **Step 4: Verify the plugin as a user would install it**

In Claude Code: `/plugin marketplace add byPawel/dokoro`, `/plugin install dokoro@dokoro`, restart. Then in an empty scratch project:

- `/mcp` lists `plugin:dokoro:dokoro` as connected.
- `/dokoro:init` creates `dokoro/current.md`.
- A new session in that project shows the SessionStart reminder; a new session in a project without a store shows nothing from dokoro.
- `/dokoro:recall` answers from `dokoro_get_current_focus` without an error.

- [ ] **Step 5: Remove the duplicate server (user's machine)**

Remove the hand-registered `dokoro` entries so the server does not run twice: `claude mcp remove dokoro` (user scope, and in each project that has its own entry). Confirm with `/mcp` that only `plugin:dokoro:dokoro` remains. Ask the user before removing entries that set a custom `DOKORO_PATH`, because those point at stores outside the project directory.

## Added during execution

- `src/utils/safe-matter.ts`: gray-matter executed `---js` front matter as code; every store file is now parsed through a wrapper that refuses it, with a lint rule against importing `gray-matter` directly.
- `dokoro_init` writes with `wx` when `skipIfExists` is true, so it never replaces an existing file or writes through a symlink.

## Out of scope

- Plugin icon and submission to the public plugin directory.
- `dokoro_compress_week` in the default server (it stays in the analytics server).
- Shared notes/blocks and context-inspector tools in the default server.
- Marker-file store discovery from a parent directory, and heal-on-open.
