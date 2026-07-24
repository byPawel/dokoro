# Council — dokoro's next wedge: memory store, memory agent, or governance tier?

**Date:** 2026-07-20 19:12
**Pipeline:** Research → Debate (parallel fallback) → Reasoning chain (3) → Resolution
**Models:** Perplexity (research), Grok (search, FOR-case, criteria), Kimi (AGAINST-case, scoring), Gemini (risk, resolution)
**Fallbacks:** `focus` returned a session plan without executing → fell back to parallel `grok_reason` / `kimi_thinking` / `openai_reason`. The OpenAI synthesis leg failed on quota (`insufficient_quota`); its role folded into the Gemini reasoning/resolution steps. Judged not to materially weaken the verdict — Grok and Kimi bounded both extremes.
**Confidence:** HIGH

---

## Original question

"Which direction should dokoro go — memory agent? subagent?" Expanded into three forks:

- **(A)** passive memory STORE (MCP tools the host agent calls) vs. active memory AGENT that autonomously curates
- **(B)** positioning: memory product vs. subagent-fleet coordination substrate
- **(C)** the meaning/governance tier: SCHEMA + retrieval-eligibility rules vs. a CURATOR SUBAGENT

Prompted by verifying Pascal Biese's "Your Agent Doesn't Have a Memory Problem" (LLM Watch, 2026-07-20) against dokoro's actual code.

---

## Phase 1 — Research (~34 sources)

- **The #1 developer complaint in mid-2026 is stale/superseded context.** Claude Code's built-in
  auto-memory stores outdated project facts; agents trust them over live code; users respond by
  DISABLING auto-memory (`CLAUDE_CODE_DISABLE_AUTO_MEMORY=1`, `/memory` toggle) rather than fixing it.
  This is precisely dokoro's verified gap.
- **Persistent text memory and auto-compaction are commoditizing.** Claude Code ships
  CLAUDE.md/MEMORY.md (~200 lines / 25KB cap, keyword search, no supersession, no status, no
  eligibility). An "active curator agent" fights first-party behavior on its home turf.
- **The BI semantic-layer framing is a category error for code** — but the underlying idea isn't.
  In code the disputed thing isn't "revenue," it's "which ADR is authoritative," "which migration
  plan is obsolete," "what's the canonical way to do auth here." Git is ground truth for *what is*,
  not for *why*, *which doc is authoritative*, or *which workaround is deprecated*.
- **Zep/Graphiti already ships temporal KG + hybrid vector+BM25+graph** and leads temporal
  benchmarks — hosted and funded. dokoro independently converged on the same architecture, which
  validates it but means architecture alone doesn't differentiate.
- Secondary complaints: retrieval token bloat from loading memory every turn; multi-agent namespace
  clobbering with no provenance.
- **Discounted as weak evidence:** the "70% KG-over-vector-RAG" preprint (arXiv:2604.14220 — n=20
  self-authored questions, 25% baseline the authors built); the "40% of enterprise leaders" stat
  (vendor page → vendor evangelist column → no survey).

## Phase 2 — Adversarial debate

**Grok, FOR the governance tier (schema form):**
- The product concept is *eligibility-filtered retrieval*: only context still in force may rank as truth.
- "It's just a schema change" is the argument FOR it under solo-maintainer economics. Ships fast,
  degrades to keyword-only, needs no Ollama.
- **dokoro already paid for the hard half.** Edges carry `valid_from`/`valid_to`;
  `FUNCTIONAL_RELATION_TYPES = ['superseded_by']` already closes the prior validity window on
  contradiction. The doc layer is the missing twin of a built mechanism — completing it, not inventing it.

**Kimi, AGAINST any new tier:**
- The machinery is *broken, not incomplete*: `as_of` is edge-only; `doc_entities` has no validity
  columns; the LLM deep-extractor omits `superseded_by` AND wins on merge conflict, so deep
  extraction destroys the one governance primitive; `ambient_context` never calls search; traversal
  is a neighborhood dump; RRF discards per-leg scores; no recency weighting; README contradicts code.
- A governance tier risks becoming a **second stale source of truth** — the exact failure users are
  disabling auto-memory to escape.
- Self-critique: "invisible engineering does not acquire users"; a solo maintainer can polish into
  oblivion; no usage signal has ever been cited.

**Key tension:** both sides converge on the *same code path*. They disagree only on whether it's
named as a feature or shipped as a fix — a marketing question, not an architecture one.

## Phase 3 — Reasoning chain

Criteria (maintainability .25 and time-to-value .20 fixed by the June council; remainder derived):
addresses-verified-complaint .18, degradation-safety-keyword-only .15, demo-ability .12,
reversibility .10. Dropped as non-discriminating: compounding lock-in (MIT/local-first makes it
anti-mission and equal across options).

| Option | Weighted |
|---|---|
| (2) Correctness/coherence pass | **7.62** |
| (1) Governance/eligibility schema | **7.45** |
| (5) Ledger + affective/friction telemetry | 5.97 |
| (4) Coordination-as-headline | 5.91 |
| (3) Curator subagent | 3.09 |

(1) and (2) are within noise — **the tie-break is a false choice.** They are one release.

**Load-bearing insight — DERIVED, NOT ASSERTED.** `truth_status` is *computed* from observable
events (validity-window closure, explicit supersede edges, archive sweep, `plan_validate`, git
activity), never from LLM classification or a hand-maintained field. This answers Kimi's
"second stale source of truth" objection **and settles fork (C) by construction**: a curator
subagent *asserts* status; a derived model *computes* it.

**Honest stress-test:** derived status doesn't eliminate staleness, it *moves* it into the event
sources. If a feature is deleted in code but no supersede edge is emitted, derived status is
confidently wrong. A manual override is required — but the model stays genuinely derived if the
override is itself an event (a `supersede <id>` command writing a terminal edge) rather than a
mutated status column.

## Phase 4 — Resolution

### Recommendation

**The next wedge is eligibility-filtered retrieval via derived validity windows.**
Ship the correctness pass and the governance schema as ONE release, correctness first.

- **KILL** the curator subagent (fork C's agent form): opaque, high maintenance, redundant with
  derived status, and fails the hard Ollama-optional constraint — it needs an LLM to deliver *any* value.
- **DEFER** coordination-as-headline (fork B) with a mechanically checkable trigger.

### Implementation order

1. **Repair internal coherence.** `as_of` on entity search; validity columns on `doc_entities`; stop
   the LLM extractor erasing `superseded_by`; wire `ambient_context` to actually call search; use RRF
   per-leg scores; add recency weighting; fix README/code drift.
2. **Add doc-level validity columns** reusing the existing edge-window mechanism, and build the logic
   to COMPUTE `truth_status` from observable events. Keep workflow `docs.status` separate — do not overload it.
3. **Flip default retrieval to in-force-only.** Expose `as_of` and `include_superseded=false`.
   Return `omitted_superseded_count` in responses.

### Answers to the direct questions

- **(i) Which fork matters:** Fork **C** is the only live one. Fork A resolves to *passive STORE*.
  Fork B is a false dichotomy until usage data exists.
- **(ii) Curator subagent:** scope creep. Wrong shape — violates local-first determinism and competes
  with first-party auto-memory on its home turf, which is what users are already disabling.
- **(iii) Semantic layer:** category error for *definitions*, **real gap for *status***. Git tracks
  "what is"; memory must track "what is authoritative" and "which workaround is deprecated."
- **(iv) June positioning:** **AMEND**, not overturn. Replacement:
  > "dokoro is a local-first agent-memory server that guarantees context eligibility through derived
  > validity windows, ensuring coding agents only act on in-force truth."

### Risk register

| Risk | L | I | Mitigation |
|---|---|---|---|
| Silent retrieval collapse — user can't tell "correctly filtered" from "memory broke" | H | H | Return `omitted_superseded_count` so agents can report what was hidden |
| Sparse-signal / cold start — no supersede edges written, so derived status does nothing | H | M | Time-based decay warnings suggesting review |
| Premature API lock-in on status enums | M | H | Expose ONLY `as_of` + `include_superseded=false`; keep the internal enum private |

### Supporting decisions

- **Ledger + affective/friction telemetry is a supporting differentiator, not the wedge.**
  "No competitor has it" does not imply demand — the verified complaint is stale context, not
  observability anxiety. BUT it is the exact cure for the correctness pass's fatal weakness
  (demo-ability 4/10): the browseable TUI showing a document turn gray the moment a supersede edge
  is drawn makes invisible governance demo-able.
- **The December 2026 checkpoint is currently UNANSWERABLE** — no usage instrumentation exists.
  Agent-identity tags on write payloads and repo-level active-writer counts must ship NOW.
  Deferral trigger for coordination-as-headline: **>15% of active repos showing >2 distinct agent
  identities writing to memory in a rolling 7-day window.**

### What would change this recommendation

If silent retrieval collapse materializes — users unable to distinguish correct filtering from
broken memory — and `omitted_superseded_count` fails to prevent it, the default filter must revert
to including all context, and the wedge becomes opt-in rather than default.

---

## Source material

Verified against code this session (v0.3.1, branch `http-bridge`):
- `src/services/vector-service.ts:307-505` — hybrid RRF, k=60, per-leg scores discarded
- `src/db/entity-tables.ts:49-61` — `entity_relations` bi-temporal columns
- `src/tools/entity-tools.ts:314,327,335` — `as_of` filter (entityId traversal only)
- `src/services/entity-extractor.ts:641,688-715` — `FUNCTIONAL_RELATION_TYPES` window closing
- `src/services/llm-entity-extractor.ts:32-34` — `VALID_RELATION_TYPES` omits `superseded_by`
- `src/db/schema.sql:46` — `docs.status` enum with no supersession
- `src/tools/context-tools.ts:11` — `ambient_context` description vs. behavior
- `README.md:109` — stale: claims `FUNCTIONAL_RELATION_TYPES` is empty; code has `['superseded_by']`

Supersedes the positioning half of `devlog/sessions/2026-06-11-00h45-council-dokoro-niche-expansion.md`
(amended, not overturned — the ledger and local-first commitments hold; the avoid-list is unchanged).
