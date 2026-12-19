# Specialized review criteria

Use only the relevant lens. These checks do not expand scope or authorize remediation.

## Architecture Lens

Use in architecture mode; inspect enough to support decisions without turning the review into a consulting engagement.

1. Map entrypoints, runtimes, stores, queues, external services, auth boundaries, deployment, and ownership from code, configs, and docs.
2. Verify claims against implementation. Docs are leads, not truth.
3. Trace the top three critical flows end-to-end.
4. For each critical flow, identify persisted state, lost state, retry path, and manual recovery.
5. Find bottlenecks and single points of failure: connection pools, queues, synchronous external calls, hot queries, and CPU work.
6. Check minimum production readiness: errors, alerts, logs, backups, rollback, admin path, CI, and environment separation.
7. Convert major choices into ADR candidates with 2-4 options and one recommended minimum.
8. Sequence work into the first safe slice, next slices, and external gates.

## Evidence Lens

Check the evidence behind each material claim:

1. Identify its exact scope and implied confidence; require traceable support or an explicit uncertainty label.
2. Prefer primary sources to summaries and independent corroboration to repeated copies of one claim.
3. Assess source quality, recency, and conflicts of interest: official or peer-reviewed records, primary data, reproducible logs, then commentary.
4. Disclose contradictions and plausible alternative explanations rather than averaging them away.
5. A source can establish existence without establishing interpretation. Check what it actually proves.
6. Missing required evidence is not verification. Name what is missing and use the appropriate status below.

Use these claim statuses:

- **Supported**: Evidence directly supports the claim.
- **Partially supported**: Only a narrower claim or a material gap remains.
- **Contradicted**: Evidence conflicts with the claim.
- **Not verified**: Evidence was sought but does not establish the claim.
- **Not checkable**: Evidence is unavailable in scope; name what is missing.

Map only material claims; a small review does not need bibliography work.

## Verification Lens

For each original item, preserve traceability to the claimed fix and inspected evidence:

```markdown
- **[VR-1] Original item**: <finding or requested change>
  - Claimed fix: <summary or none>
  - Evidence checked: <files, lines, commands, or quoted text>
  - Status: <one of the statuses below>
  - Residual risk: <remaining concern or none>
```

Use these statuses:

- **Verified**: Evidence addresses the failure scenario.
- **Partially verified**: Some support, but a gap remains.
- **Not verified**: The fix is absent or does not address the issue.
- **Obsolete**: Surrounding design changed so the item no longer applies.
- **Not checkable**: Required evidence is unavailable; name it.

Inspect the revised artifact independently of its author's response. Check the original failure and revision-induced regressions.

## Multiple Lenses

Use the smallest useful set; broad high-risk work may justify 3–5 independent lenses:

- **Correctness**: Invariants, edge cases, state transitions, and data contracts.
- **Security**: Auth, authorization, secrets, injection, privacy, and abuse paths.
- **Tests**: Meaningful assertions, negative paths, integration seams, and false confidence.
- **Architecture**: Ownership, dependency direction, public contracts, migration safety, and operability.
- **Operations**: Logs, alerts, recovery, rollback, background work, queues, and manual intervention.
- **UX / Operator UX**: Error clarity, affordances, defaults, and human recovery paths.
- **Economics**: Cost, latency, quota, support burden, and operational leverage.
- **Devil's Advocate**: Strongest counterargument, hidden assumptions, cherry-picking, overgeneralization, and the “so what?” test.

Inspect independently before synthesis. Merge duplicate findings; agreement is stronger only with different evidence. Every final claim must trace to evidence or a lens note. Preserve adversarial critical findings unless evidence disproves them and explain that decision. Disclose confidence and blind spots from scope, time, tooling, or missing files.
