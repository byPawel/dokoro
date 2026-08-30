# dokoro browse — gaps & friction inventory (2026-07-01)

Source: code-explorer sweep of src/cli/* + council deliberation
(devlog/sessions/2026-07-01-council-browse-interactivity.md).
Status legend: IN-FLIGHT = being implemented today; PLANNED = goes into the
gap-fixing plan; DEFERRED = explicit later phase; REJECTED = council-rejected,
do not build.

## Interactivity gaps

- Display-only layers with zero actions (claims, agents, sweep, weekly,
  archive, current) — IN-FLIGHT partial: `r` release-stale-claim (liveness-
  gated, no force) and `p` single plan transition (draft→active→completed,
  fresh-read gated) land today; the rest stay read-only by design.
- Questions / feedback / entity memory layers had NO browse view —
  IN-FLIGHT: read-only `questions` + `feedback` categories land today;
  entities view PLANNED (needs a card design for graph data).
- No help / key discoverability — IN-FLIGHT: `?` help overlay lands today.
- No open-in-$EDITOR — DEFERRED phase 3: requires an Ink raw-mode
  suspend/resume spike first; abandon if terminal restore proves unstable.
- Inline answer-question — REJECTED (claims the reserved NL-query wedge,
  adds a 4th typing mode; $EDITOR is the escape hatch once it lands).
- Generic action menu / command palette — REJECTED (overengineering at
  <20 actions).
- Multi-select batch archive — REJECTED (batch mutation vs live agents,
  no undo).

## UX friction (PLANNED candidates)

- No jump-to-category: no `--category` / `--query` CLI flag; always starts
  at the category list.
- No `--json` dump mode: non-TTY fallback prints only category counts —
  browse data is unscriptable.
- Categories level lacks the `N/M` position counter items level has.
- Sort order hardcoded per category; no user-facing sort/group toggle.
- Filter resets on every items→categories→items round trip.
- No undo for archive actions from the TUI (file must be hunted manually).
- No no-color / accessibility mode; ANSI color names hardcoded.
- useInput handler size — RESOLVED today: refactored to explicit mode
  dispatch (confirm > help > search > filter > normal).

## Infrastructure friction (PLANNED candidates)

- Claims/agents are 1500ms-polled; no DB change-notification mechanism.
- JSON.stringify hash as items-list change detector (fine at dozens of
  items; revisit if archive grows large).
- Module-level cooldown state in semantic-search.ts (refactor only if
  ever used server-side).
- browse-ui.tsx itself has no tests (only the pure data/live/fuzzy/markdown
  layers are covered); ink-testing-library not set up.

## Strategy fence

- Local "dialectic-style" NL query over memory layers = the NEXT wedge,
  deliberately not half-built in browse (semantic `s` search stays lookup-
  only).
