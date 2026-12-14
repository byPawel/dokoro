# dokoro plugin for Claude Code

Gives Claude Code a per-project, multi-layer memory (working, episodic, semantic, procedural, affective) and the tools for several agents to share a project without overwriting each other.

## Install

```sh
/plugin marketplace add byPawel/dokoro
/plugin install dokoro@dokoro
```

Then, in each project where you want memory:

```
/dokoro:init
```

## Prerequisites

- Node.js 22 or newer. The server is started with `npx -y dokoro`; the first start downloads the package.
- Optional: a running [Ollama](https://ollama.com) for semantic search (`search_universal`) and deep entity extraction. Everything else works without it.

## What you get

| Component | Name | What it does |
|---|---|---|
| MCP server | `dokoro` | The dokoro tools: session log and recall, entity graph, plans, feedback, questions, presence, file claims, handoffs, archive |
| Skill | `dokoro-memory` | Loads on its own; tells Claude which memory layer and tool fits each kind of information |
| Skill | `coordination` | Loads on its own when several agents or sessions share a project; presence, file claims and handoff protocol |
| Command | `/dokoro:init [path]` | Creates the `dokoro/` store in a project and checks the server |
| Command | `/dokoro:recall [topic]` | Recalls what earlier sessions recorded about a topic, or the current focus |
| Hook | `SessionStart` | In projects that already have a store, reminds Claude to load the current focus and handoff inbox |

## Where data lives

Each project gets its own store at `<project>/dokoro` (Markdown files plus SQLite under `dokoro/.dokoro`). Nothing is shared between projects and nothing leaves your machine. The server never creates a store on its own: until `/dokoro:init` has run in a project, the dokoro tools refuse and say so, and nothing is written there. Decide per project whether to commit `dokoro/` or ignore it.

To keep the store elsewhere, set `DOKORO_PATH` in your environment before starting Claude Code.

## Notes

- The hook is read-only and prints nothing in projects without a store.
- A store is project data. If you open a repository you do not trust that ships its own `dokoro/` folder, its contents reach Claude as context like any other file in that repository.
- The server is started with `npx -y dokoro` from the project directory, so npm resolves it the usual way: a `dokoro` binary in that project's `node_modules` or a registry set in its `.npmrc` takes precedence. Keep that in mind in repositories you do not trust.
- File claims and the workspace lock are advisory: they coordinate cooperating agents and do not block writes.
- If you already registered dokoro by hand (`claude mcp add dokoro ...`), remove that entry so the server does not run twice.

## Local development

```sh
claude --plugin-dir ./plugin
```

To run the plugin against a local build instead of the published package, point `plugin/.mcp.json` at `node /absolute/path/to/dokoro/bin/dokoro.js` (do not commit that change).
