# Judge council — dokoro vs Claude Code built-in memory (2026-08-28)

**Question:** Does dokoro still make sense now that Claude Code ships built-in auto-memory (per-project memory dir + MEMORY.md index, auto-loaded, age-stamped recalls)?

**Pipeline:** grounding (Perplexity, Gemini search; Grok search returned nothing) → parallel reasoning (Grok adversarial, Kimi framings, DeepSeek capability matrix) → first judge with pre-mortem (OpenAI) → final synthesis (Gemini declined to verdict, acted as summarizer; convergence of the other four carries the ruling).

## Verdict: NARROW (dokoro keeps making sense, but its sense has moved)

Probability-weighted (DeepSeek): KILL 0.10 / CONTINUE-as-is 0.20 / NARROW 0.70. Grok and the OpenAI first judge converged on the same substance under the label PIVOT ("temporal truth + coordination middleware, MCP server as adapter").

## What built-in memory commoditizes vs what survives

- **Commoditized now:** solo persistence, auto-load, index recall. The "Claude forgets between sessions" pitch is dead.
- **Copyable within ~12 months (single-harness scope):** staleness handling, crude as_of, hybrid retrieval, plan lifecycle — age-stamped recalls already exist in the harness. **The July eligibility wedge, if scoped to one harness, is in this bucket.**
- **Structurally hard for first-party (own this):** cross-tool MCP exposure (any client, not Claude Code only), multi-agent write coordination (file claims, agent-identity writes, active-writer counts, presence), governance/auditability tied to cross-agent provenance, and bi-temporal as_of **when fed by cross-agent event streams**.

## Amendment to the 2026-07-20 council verdict

1. **Coordination promoted from deferred to primary.** The Dec 2026 "coordination-as-headline" checkpoint is overtaken: coordination is the category-3 moat, not an optional later headline. The instrumentation that was to answer the checkpoint (agent-identity write tags, active-writer counts — shipped) now feeds the wedge instead of merely gating it.
2. **Eligibility wedge reframed, not killed.** Derived validity windows / event-computed `truth_status` survive as the *mechanism*, but the wedge only defends when its event stream includes cross-agent / cross-client writes. Standalone single-harness eligibility is first-party-copyable.
3. **No-split-brain coexistence policy (new):** Claude built-in memory owns private preferences and expendable notes; dokoro owns shared, claimed, time-scoped, auditable state. Where a fact needs temporal authority, MEMORY.md should hold a pointer into dokoro, never a competing copy. No bidirectional sync without a concrete user.
4. **Local-first + ledger commitments HOLD** (June 2026 verdict unaffected). Avoid-list unchanged.

## Pre-mortem (OpenAI judge) — top failure causes at Aug 2027

1. No external buyers — unaddressed today; needs design partners / adoption gates before more product engineering.
2. First-party or incumbents close the gap — partially addressed by portability + observable-event reducers; real defense is cross-harness interop and proven coordination outcomes.
3. Pivot raises maintenance burden — requires cutting core surface (keep event ledger, validity reducers, as_of, claims/identity; demote graph/RRF/plans/feedback to substrate/modules frozen unless instrumentation proves use).

## Hard gate (Dec 2026)

Product investment continues only with ≥3 non-author weekly-active deployments (≥2 multi-agent or multi-client, logs showing repeated temporal filtering or prevented claim conflicts). If only tachibot passes → dokoro narrows officially to personal infrastructure + portfolio asset, which remains a valid reason to exist (Kimi: as tachibot infrastructure, everything load-bearing survives; as portfolio, nothing is commoditized). Archive only if tachibot itself stops depending on it.
