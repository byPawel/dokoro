---
name: dokoro-memory
description: This skill should be used when the user asks to "remember this", "log this session", "save progress", "what did we decide", "what did we do last time", "track this plan", or when work in a project with a dokoro store reaches a decision, a finished step, or a session end. Explains which dokoro memory layer and tool to use for each kind of information.
---

# Dokoro memory layers

Dokoro stores agent memory per project, in a `dokoro/` folder at the project root. Each kind of information has its own layer; putting a fact in the right layer is what makes it findable later. If a tool reports that dokoro is not initialized, stop and suggest `/dokoro:init` instead of retrying.

## Pick the layer

| Information | Layer | Write with | Read with |
|---|---|---|---|
| What is being worked on right now, notes, progress | Working | `dokoro_session_log`, `dokoro_update_current_section` | `dokoro_get_current_focus`, `dokoro_workspace_status` |
| What happened in a finished session | Episodic | `dokoro_workspace_dump`, `dokoro_session_summary_add` | `dokoro_session_recall`, `search_dokoros` |
| Facts about things: services, files, people, decisions and how they relate | Semantic | `dokoro_entity_extract_deep` | `dokoro_entity_graph` |
| Multi-step work with checkable items | Procedural | `dokoro_plan_create`, `dokoro_plan_check`, `dokoro_plan_blocker` | `dokoro_plan_status`, `dokoro_plan_list` |
| Whether a tool or approach worked | Affective | `dokoro_feedback_record` | `dokoro_feedback_query`, `dokoro_feedback_route` |
| Open questions blocking work | Working | `dokoro_question_add`, `dokoro_question_answer` | `dokoro_question_check`, `dokoro_question_list` |

## Session rhythm

1. **Start.** Call `dokoro_get_current_focus`. For a topic with history, also call `dokoro_session_recall` with a `query`. Call `dokoro_question_check` before starting anything that open questions could block.
2. **During work.** Call `dokoro_session_log` when something worth finding later happens: a decision and its reason, a finished step, a dead end and why it failed. One entry per event, written so it makes sense without the conversation. Do not log routine tool output.
3. **End.** Call `dokoro_workspace_dump` with a `reason` to save the session to the daily log. Add `dokoro_session_summary_add` when the session produced decisions that a later session should be able to recall by topic.

## Rules that prevent bad memory

- Record the reason with every decision. "Chose X" without "because Y" cannot be re-evaluated later.
- Use `dokoro_entity_graph` with `as_of` to ask what was true at a past date; the graph is bi-temporal, so superseded facts are kept, not overwritten.
- Validate a plan with `dokoro_plan_validate` only when its items are really done; validation archives the plan.
- Record feedback for failures as well as successes, with `error_message` on failures. `dokoro_feedback_route` ranks tools by a confidence-adjusted success rate and needs both to be useful.
- Search before writing a long entry: `search_dokoros` (keyword) or `search_universal` (hybrid semantic search, available only when Ollama is running).
- Never put secrets, tokens or credentials into any dokoro tool. The store is plain files and SQLite inside the project.

For work shared between several agents or sessions, use the `coordination` skill.
