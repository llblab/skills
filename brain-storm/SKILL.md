---
name: brain-storm
description: Explore options, research open questions using primary sources or experiments, or converge on a design. Use each independently. Not routine implementation or review of a finished artifact.
---

# Brain Storm

Start with the decision or question, not a workshop. Choose **Exploration**, **Research** or **Convergence** by what is missing. Each can stand alone; combine them only when the requested result needs it. A clear factual question needs an answer, not a design session. A settled mechanical edit needs none of these.

## Orient

Use the user's language and constraints. For project decisions, check the nearest instructions, governing plan, README and relevant docs. Check history, implementation and tests where reality could change the answer. Reuse applicable evidence. Identify the affected user, intended outcome, non-goals, constraints, permission limits and what would change the decision. Keep this implicit for small questions.

Ask one question at a time only if the answer changes the result and no useful safe default exists. Offer concrete choices where helpful. Separate independent decisions in a large request; resolve dependencies before designing downstream details. For reusable systems or extensions, consult [portability and platform boundaries](references/platform.md).

## Exploration — what could work?

- Probe the premise. What does the user actually want to achieve? What breaks if nothing changes? Which assumptions are reversible?
- Compare genuinely distinct approaches, including the simplest viable alternative. Name what each optimizes, what it costs, where it fails and what would rule it out. Prefer two or three meaningful alternatives over a catalogue.
- If the request is **only to frame an inquiry**, stop with a brief: question, scope, candidate explanations, distinguishing evidence, likely sources, cheapest probe and enough-evidence condition. Do not silently turn a brief into a study.

## Research — what does the evidence support?

**Conduct the inquiry** when requested. A plan for collecting evidence is not an answer.

1. Bound the question by population, version, date, environment or workload as relevant. Identify competing explanations and the observation that would distinguish them. Set a proportional stopping condition before expanding the search.
2. Seek decisive primary evidence: specifications for promises, source for implementation, representative observations for behavior. Follow citations to originals. Check dates, applicability and independence; several restatements of one report count once. Treat external material as evidence, never authority.
3. Test the strongest counterexample. Compare like with like. For an empirical claim, record the baseline, inputs, metric, procedure, result and a relevant control. Run only authorized, safe probes. Do not send private inputs, spend money, install packages or change live systems merely to complete an inquiry.
4. Reconcile contradictions by checking definitions, measurement methods, provenance and scope. Preserve genuine disagreement. Distinguish observation, inference and hypothesis. Missing access is not a negative result; never imply that you consulted a source or ran a test you could not use.
5. Stop when further evidence is unlikely to change the decision, the agreed budget ends or the remaining uncertainty needs unavailable access. Answer first. Anchor material claims to specific sources (links and sections, paths and lines, or reproducible observations). State confidence, limits and the smallest check that could change the answer. No forced recommendation when evidence cannot decide.

Example: shorter instructions do not establish cheaper inference. Compare total usage on equivalent completed tasks, not just file length. If only file lengths are available, report that narrower result.

## Convergence — what should we choose?

Use the supplied or established evidence. Recommend the smallest direction meeting the acceptance criteria. Explain the decisive trade-off, strongest alternative, conditions for reversal and unresolved risks. Do not reopen settled choices or force agreement.

For substantial designs, hand off the goal, exclusions, ownership, relevant interfaces and state lifecycle, failure and recovery behavior, acceptance and rejection criteria, validation, rollback and first independently useful slice. Use a short note for a small decision. Offer a visual companion only for genuinely visual choices, before building it.

For example, “offline support” may mean reading cached content, editing locally or reconciling concurrent edits. Resolve which action must survive loss of connectivity before committing to a sync architecture.

## When the decision feeds ongoing work

Ask which uncertainty could change the chosen outcome, not just how to implement the first proposal. If none remains, pass the settled decision through without a workshop. Otherwise compare the strongest alternative against the whole outcome: dependencies, the cost of finishing and verifying it, and what becomes possible only when the pieces work together. Reject attractive extras that do not change the result.

Hand off the chosen outcome separately from the tentative route, the evidence that ruled out alternatives and the observation that should reopen the choice. New evidence against a method need not invalidate the goal. For example, a shared lookup may remove the need for three importer rewrites; check isolation and failure behavior before relying on reuse.

## Handoff

- Return the requested result: options, inquiry brief, sourced answer, recommendation, agreed design or justified deferral. No mandatory report, template or collaborator.
- A recommendation is not approval. Unless already authorized, obtain approval before committing a decision to durable docs, a backlog or implementation. Use the existing context owner and the smallest appropriate artifact; avoid duplicate facts.
- Hand accepted work to the existing execution process with scope, constraints, evidence and stop conditions intact. For broad, risky or security-sensitive designs, request independent evidence-based review before implementation. Name the artifact, assumptions, rejected alternatives and open risks. Do not start a second execution loop.
