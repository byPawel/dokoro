---
name: coordination
description: This skill should be used when several agents, subagents, worktrees or sessions work in the same project, or when the user asks to "hand off", "leave a note for the next session", "claim these files", "who is working on this", "check for conflicts", or "pick up where the last agent stopped". Covers dokoro presence, advisory file claims, the workspace lock and handoffs.
---

# Coordinating agents with dokoro

Dokoro lets agents that share a project see each other and avoid overwriting each other's work. Everything here is **advisory**: claims and locks inform cooperating agents, they do not block the file system. An agent that skips the protocol can still write anywhere.

## Identity

Pick one stable `agent_id` for the session (for example `claude-main`, or the subagent's name) and pass the same value to every call below. Liveness and claim ownership are keyed on it; a changed id looks like a different agent.

## Protocol

1. **Arrive.** Call `dokoro_presence_ping` with `agent_id` and a short `current_focus`. Then call `dokoro_presence_list` to see who else is live, and `dokoro_handoff_inbox` for work left for this agent.
2. **Take a handoff.** Call `dokoro_handoff_claim` with the `handoff_id`. The claim is atomic: if it fails, another agent already took it, so pick different work.
3. **Before editing files.** Call `dokoro_file_claim` with `paths`, `agent_id` and an `intent`. The claim is all-or-nothing: if any path is held by a live agent, nothing is claimed. In that case do not pass `force`; work on something else or ask the user. Use `force` only to take over a claim whose holder is no longer live.
4. **While working.** Repeat `dokoro_presence_ping` during long work so claims stay marked live (a heartbeat older than 15 minutes reads as stale).
5. **Leave.** Call `dokoro_file_release` with `all: true`, then `dokoro_handoff_write` with a `summary` and `open_items` if anything is unfinished. Name `to_agent` only when the work is meant for one specific agent.

## Other tools

- `dokoro_claim_list`: all open file claims with holder liveness. Check it before starting a broad refactor.
- `dokoro_workspace_claim`: a lock on the whole working memory for one `task`. Use it for a single-writer session; use file claims when several agents work in parallel.
- `dokoro_question_add` / `dokoro_question_answer`: leave a question another agent or the user must answer; `dokoro_question_check` shows blocking ones.
- `dokoro_active_writers`: how many distinct agents wrote to memory recently.

## Writing a good handoff

Write the summary for a reader with no access to this conversation: what was done, what state the code is in (builds? tests pass?), and what was decided and why. Put each remaining task in `open_items` as one actionable line with the file or command it concerns. State unverified assumptions as unverified.

## Dispatching subagents

When delegating to subagents that edit files, give each its own `agent_id` and tell it to claim its files first and release them when done. Subagents see dokoro only if they have the MCP tools; otherwise claim on their behalf before dispatch and release after they return.
