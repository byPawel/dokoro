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

Each project gets its own store at `<project>/dokoro` (Markdown files plus SQLite under `dokoro/.dokoro`). Nothing is shared between projects and nothing leaves your machine. Starting the server creates nothing. Run `/dokoro:init` to create the store; a tool call made before that only creates an empty runtime folder, `dokoro/.dokoro`. Decide per project whether to commit `dokoro/` or ignore it.

To keep the store elsewhere, set `DOKORO_PATH` in your environment before starting Claude Code.

## Notes

- The hook is read-only and prints nothing in projects without a store.
- File claims and the workspace lock are advisory: they coordinate cooperating agents and do not block writes.
- If you already registered dokoro by hand (`claude mcp add dokoro ...`), remove that entry so the server does not run twice.

## Local development

```sh
claude --plugin-dir ./plugin
```

To run the plugin against a local build instead of the published package, point `plugin/.mcp.json` at `node /absolute/path/to/dokoro/bin/dokoro.js` (do not commit that change).
