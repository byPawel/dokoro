---
name: recall
description: Recall what earlier sessions recorded in dokoro about a topic, or the current focus when no topic is given.
argument-hint: "[topic]"
---

Recall prior context from dokoro. Topic: `$ARGUMENTS`

**No topic given:** call `dokoro_get_current_focus`, `dokoro_handoff_inbox` and `dokoro_question_check`, then summarize what is in progress, what was handed off and what is blocked.

**Topic given:** run these in parallel and merge the results:

- `dokoro_session_recall` with `query` set to the topic
- `search_dokoros` with `query` set to the topic
- `dokoro_entity_graph` with `query` set to the topic
- `search_universal` with the topic, if that tool is available

Then answer with what was decided and why, what was done, and what is still open. Give the date and source entry for each point so the user can check it. Lead with the newest information, and when entries contradict each other say so and name the newer one. If nothing is found, say that plainly; do not fill the gap from general knowledge. If a tool reports that dokoro is not initialized, suggest `/dokoro:init`.
