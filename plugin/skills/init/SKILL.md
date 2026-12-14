---
name: init
description: Set up a dokoro memory store in the current project and check that the dokoro MCP server works.
argument-hint: "[project-path]"
disable-model-invocation: true
---

Set up dokoro for a project. Target: `$ARGUMENTS` if given, otherwise the current project root.

1. Call `dokoro_init` with `projectPath` set to the absolute path of the target. Always pass the path explicitly, and make this the first dokoro call. If the store already exists, leave it as is; do not pass `skipIfExists: false` unless the user asks to reinitialize, because that overwrites `README.md` and `current.md` in the store.
2. If the dokoro tools are missing or the call fails, stop and report it: the server is started with `npx -y dokoro` and needs Node.js 22 or newer, and `/mcp` shows its status.
3. Call `dokoro_workspace_status` and `search_status`.
4. Report in a few lines: where the store was created (or that it already existed), whether semantic search is available (it needs a running Ollama; everything else works without it), and that the `dokoro/` folder holds project memory, so the user should decide whether to commit it or add it to `.gitignore`. Do not edit `.gitignore` without being asked.
