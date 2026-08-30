# dokoro → more agentic + cloud-ready for tachibot pairing (council, 2026-07-02)

Ranked proposals from a 3-model brainstorm (gemini, grok, openai/gpt-5.4) +
perplexity research + gemini_judge ranking; re-checked against the
per-project-isolation ruling (devlog/sessions/2026-07-02-council-per-project-
vs-global-scope.md). Effort: S≈1d, M≈2-4d, L≈1-2wk.
Verification pending: Fable + Opus adversarial review.

1. **Env-based identity bootstrap** — S — Working + core startup.
   Cold-start headless identity from env (DOKORO_AGENT_ID/RUN_ID, GITHUB_RUN_ID,
   CI_JOB_ID, HOSTNAME, generated fallback) → run manifest, migrations, WAL,
   first session_log. Foundational unlock for headless tachibot swarms.
   Isolation: explicit per-project path only, no auto-discovery.

2. **Lease-fenced claims + WAL single-writer** — M — Working + core storage.
   lease_id/holder_id/epoch/expires_at + CAS renewal + fencing tokens; stealable
   only with proof of stale token. Enforced WAL + busy-timeout retry at Drizzle
   layer. Prevents zombie writes from crashed sub-agents, SQLite deadlocks.

3. **Sandbox doctor preflight** — S — core + analytics.
   `dokoro doctor`: WAL/busy-timeout/migrations/writable-paths/LanceDB/env
   identity/clock-skew/stale leases; JSON + human remediation. Fail fast in
   ephemeral sandboxes.

4. **Local dialectic NL query** — L — all layers. THE next wedge.
   memory_query_dialectic: NL → local SQL + vector + entity-graph retrieval →
   evidence, counterevidence, unresolved questions, confidence. No network.
   Isolation: current project's store only.

5. **CAS local snapshot packs** — L — all layers.
   snapshot_create/inspect/restore: content-addressed packs (SQLite dump +
   LanceDB fragments + workspace files + manifest + schema version). Bootstrap +
   handoff between ephemeral containers. STRATEGY FENCE: local disk only —
   pushing packs remote = the rejected cloud-sync product. One pack = one
   project, explicit restore path.

6. **Claimable work orders** — M/L — Procedural + Working.
   work_order_add/claim/update/complete/fail with objective, inputs, artifacts,
   required claims, budget, provenance. STRATEGY FENCE: passive ledger — dokoro
   records claims, never assigns/schedules (that's tachibot's job).

7. **Council consensus + model provenance ledger** — S — Procedural + Affective.
   model_id + temperature in schemas; council_feedback ingests tachibot
   council/judge agreements & disputes. Most pairing-specific item.

8. **Capability roster** — S/M — Working (presence).
   presence_ping + declared capabilities; presence_match_capabilities.
   STRATEGY FENCE: data only, tachibot routes. ISOLATION FLAG (strongest):
   must be same-project presence only or cut — a cross-project agent
   directory conflicts with the isolation ruling.

Cross-cutting: items 1-4 = the core (3-model convergence). Build order
(judge-endorsed): 1 → 2 → 3 (foundation) → 6 + 8 (coordination) → 5 + 4
(payoffs). No proposal touches honcho/mem0 interop or hosted sync.
Models: perplexity, gemini, grok, gpt-5.4, gemini_judge — all OK, no failures.
