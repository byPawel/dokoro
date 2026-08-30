# Verified roadmap: dokoro agentic + cloud-ready (post Fable/Opus verification, 2026-07-02)

Two adversarial verifiers (Fable: feasibility vs actual code; Opus: strategy/
safety vs positioning + prior plans) reviewed the council's 8 proposals
(assets/documents/agentic-cloud-ready-proposals-2026-07-02.md). Convergent
result: council overestimated effort ~5x by missing already-shipped code.

## Verdict table (both lenses merged)

| # | Proposal | Feasibility (Fable) | Strategy (Opus) | Final |
|---|---|---|---|---|
| 1 | Env identity bootstrap | EXTEND ~0.5d (resolver only; drop run manifest) | KEEP + fence: identity never selects the store; no registry seed | **DO** |
| 2 | Lease-fencing + WAL | REFUTE — already shipped (WAL+busy_timeout db/index.ts:131-133; CAS takeover file-claim-tools.ts:227-275; fencing inapplicable to advisory claims) | KEEP (didn't know it shipped) | **ALREADY DONE — no work** |
| 3 | Sandbox doctor | BUILD 0.5-1d (cut clock-skew — timestamps are single-clock SQLite) | KEEP + fence: inspects ONLY resolved DOKORO_PATH, no filesystem scanning | **DO** |
| 4 | Dialectic NL query | BUILD, M not L — retrieval substrate shipped (search_universal RRF, bi-temporal graph, Ollama plumbing); 2-3d quality spike first | KEEP + fence: local/pluggable model only, never hosted-by-default; jumps coordination items — it IS the wedge | **SPIKE then BUILD** |
| 5 | CAS snapshot packs | REFUTE design — dir copy + sqlite .backup() + manifest = S/M | Hardest fence or CUT: container-handoff rationale IS the rejected cloud-sync; local-only, refuse cross-project restore | **DEFER/CUT** (simple local snapshot only if concrete need) |
| 6 | Work orders | EXTEND handoffs ~1d (claimed→completed/failed + artifacts) | CUT as new surface (budget/required-claims = scheduler creep; duplicates shipped handoff_write/inbox/claim) | **FOLD into handoffs** (no budget, no preconditions) |
| 7 | Model provenance | EXTEND ~0.5d (metadata_json exists; add json_extract filter to feedback_query) | KEEP — most on-strategy; dokoro records, tachibot's FeedbackRouter decides | **DO (first quick win)** |
| 8 | Capability roster | EXTEND ~0.5d (capabilities_json on presence ping/list); REFUTE match tool | KEEP de-fanged: no presence_match_capabilities (routing creep); per-project only | **DO (data only)** |

## Final build order (~4-6 days total vs council's ~26)

1. **#1 identity resolver** (0.5d) — env → CI vars → hostname → generated; foundation for attribution.
2. **#7 provenance convention + feedback_query filter** (0.5d) — highest pairing value per day.
3. **#8 capabilities field on presence** (0.5d) — tachibot filters presence_list itself.
4. **#3 dokoro doctor** (0.5-1d) — headless sandbox fail-fast.
5. **#6-as-handoff-lifecycle** (~1d) — completed/failed transitions + artifacts on existing handoffs.
6. **#4 dialectic query SPIKE** (2-3d) — gate: local-model counterevidence quality must be credible; then M build. The strategic wedge.
- #2: nothing to build (verify before ever re-proposing: de37a57-era code).
- #5: deferred; if container bootstrap becomes concrete, ship `sqlite backup + tar + manifest`, local paths only, refuse cross-project restore.

## Standing fences (from prior-plan conflict check)

- tachibot orchestrates, dokoro records/serves (2026-05-22 plan) — no budget
  fields, no match/assign tools, no authoritative model rankings in dokoro.
- Per-project isolation permanent (2026-07-02 ruling) — nothing here meets its
  flip condition; #1 identity must never become a cross-project join key.
- Presence/handoffs/shared-blocks already shipped (2026-06-04 plan, schema v12)
  — extend those tables, never build parallel surfaces.
