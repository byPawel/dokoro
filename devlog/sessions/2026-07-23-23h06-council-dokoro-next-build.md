# Council — What should dokoro build next to win?

**Date:** 2026-07-23 23:06
**Query:** What should dokoro (complex, solo-built, multi-layer memory MCP for coding agents; no benchmark, tiny distribution) build next to win a defensible niche vs Mem0/Zep/Letta/deepagents — and is its complexity fatal or fixable?
**Models:** grok, kimi, qwen, gemini (gpt-5.x dropped out on quota)
**Pipeline:** Research (grok_search + perplexity_ask) → Debate (grok/kimi/qwen) → Reasoning (grok→kimi) → Resolution (gemini_judge)

## Research summary
- Mem0 wins on **distribution/DX** ($24M, ~50K stars), not accuracy — 49% LongMemEval vs Zep's 63.8%. **Distribution beats benchmark.**
- **Coding-specific memory** (tool outcomes, code-entity relations, workspace, procedural) is repeatedly cited as **under-served** — "memory layers rarely integrate these natively."
- **Multi-agent governance** is an open gap but "emerging, not mainstream." File-locking demand split: grok "high" vs perplexity "niche."
- **Affective/tool-performance memory** has LOW explicit demand in 2026 discourse.
- Simple API wins DX; rich only wins for genuinely stateful use (Letta).

## Debate highlights
- **grok (FOR coordination wedge):** only uncopyable axis; incumbents assume single-writer so can't easily follow; swarms collide now.
- **kimi (AGAINST leading with it):** niche + too-early + no moat (bolt-on in a weekend) for a solo pre-revenue project. Sequence B(simplify)→D(coding memory)→C(benchmark).
- **qwen (reframe):** lever is **distribution not product** — make dokoro the default enforced memory inside tachi-agent's runtime; demand validated by usage, no benchmark needed.

## Reasoning chain
- Solo-survival criteria ranked: demand-certainty > effort-to-proof > zero-CAC distribution > legibility > **moat-durability LAST** ("unused moats are worthless"). #1 job = close a real usage loop.
- Cold standalone coordination demo FAILS top gates; qwen's runtime-default path PASSES.
- Public headline = **coding-agent memory (D)** now; coordination (A) graduates to headline only when telemetry shows multi-runtime traffic + resolved conflicts.

## Final recommendation (gemini resolution)
- **Headline:** "the native memory layer for coding agents."
- **Complexity is currently FATAL as exposed (60 tools) but FIXABLE** via a **router/facade** — expose 3-5 high-level MCP tools, route internally to the 60. Don't delete; hide.
- **First 3 actions:** (1) build the facade; (2) hardcode dokoro as default in tachi-agent; (3) ship proof demo of recalling code relations.
- **Critical dependency:** assumes tachi-agent has real external users. If ~zero → fallback to a **drop-in MCP integration for Cline/Aider**.
- **Confidence:** High on the wedge (coding memory + facade); Medium on distribution (depends on tachi-agent's actual user count).

## Notable updates vs prior advice
1. Reversed "lead with multi-agent coordination" → coordination is too-early to headline; lead with coding-agent memory, keep coordination as invisible infra that graduates on telemetry.
2. Sharpened "complexity is fixable by positioning" → it needs an actual **API facade (router pattern)**, a build task, not just a pitch change. Gemini flags the raw 60-tool surface as currently "fatal."
