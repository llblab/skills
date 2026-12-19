---
name: re-review
description: Review code, PRs, plans, docs or architecture; assess readiness, fact-check claims or verify fixes. Evidence and verdict only. Never automatically remediate.
---

# Re-Review

## Review-Only Boundary

Read artifacts, call sites, tests, docs, logs, configs, cited sources, and supplied evidence. Run non-destructive inspection, lint, tests, and diff commands. Write a review file only when explicitly requested. Do not edit implementation or tests, commit, push, publish, deploy, or post external comments. After an implementation stage, review the exact handed-off revision or snapshot. Confirm the checks cover that state; treat the author's conclusions as claims, not proof. Test a counterexample independently. If the state moved, narrow the verdict or request a stable target. Return findings to the authorized executor. Remediation requires authorization and exits review mode.

## Scope

Choose the smallest sufficient mode:

- **Quick**: Small diff, one pass, strongest 1–5 findings, no broad scan.
- **Focused**: Default artifact/module review.
- **Architecture**: System readiness, scaling, migration, or architecture handoff.
- **High-stakes**: Security, money, auth, data loss, privacy, migrations, irreversible decisions; add an independent second or available subagent pass and reconcile by evidence.
- **Verification**: Prior findings against a revised artifact.
- **Fact-check**: Material claims against inspectable evidence.

A quick review stays near the changed flow and its immediate failure boundaries. A focused review follows affected callers, contracts, and tests; architecture mode widens to critical system flows. High stakes increase the required evidence, not the number of cosmetic findings. Mode labels are not extra phases that every review must traverse.

Add independent lenses only when risk or breadth repays them. If ambiguity leaves no safe default, ask for the mode.

Resolve the target:

- No target: Current branch diff.
- PR URL or number: That PR's diff.
- File path: The file plus relevant call sites and tests.
- Directory: Module or architecture review.
- Markdown plan, specification, brainstorm, or ADR: Document review.

Gather the minimum context that can change the verdict:

1. Read applicable project instructions, including local review or validation requirements.
2. Inspect status and diff when reviewing current work. Separate the proposed changes from unrelated work already present.
3. Read implementation and tests together when code is in scope.
4. Inspect related documentation, plans, schemas, routes, configuration, and callers when they affect correctness.
5. Identify trust boundaries and risk areas: auth, secrets, validation, money, migrations, concurrency, privacy, and external APIs.
6. For architecture, establish team constraints, target scale, deployment shape, and critical flows.
7. For verification, identify original findings, claimed fixes, and the revised artifact or diff.
8. For multiple lenses, choose only those that cover consequential uncertainty in the target.

Do not expand to a repository-wide audit merely because more files are available. The target and risk determine the inspection boundary.

## Inspect

For code, check:

- Correctness, edge cases, invariants, state transitions, and errors.
- Auth/authorization, secrets/privacy, input validation, injection, CSRF, SSRF, rate limits, and abuse paths.
- Assertions, negative paths, fixtures, integration seams, and false confidence.
- Dead work, one-use abstractions, duplication, misleading names, ownership, coupling, public contracts, and migration safety.
- N+1 queries, blocking work, query shape, hot paths, memory, latency, quota, and cost where relevant.

For simplification, trace the real flow first. Report an exact cut and simpler replacement: omit unnecessary work, inline one-use indirection, reuse local paths, prefer native/standard-library capability, then installed dependencies before custom machinery. Do not flag complexity that earns safety, correctness, operability, accessibility, or an explicit requirement.

For documents, inspect:

- Why the decision exists, not only what will be done.
- Scope, non-goals, constraints, acceptance criteria, and rejection criteria.
- Risks, trade-offs, migration plan, rollback plan, and open questions.
- Whether an autonomous implementer could start safely from the document.
- Whether subjective work has references, anti-references, and preview gates.
- Whether factual claims trace to evidence and disclose uncertainty.

## When work spans several passes

Review the integrated result against the original outcome, not just the latest diff or the number of completed tasks. Trace one user-visible path across the changed boundaries. What can still fail when every local check passes? Distinguish a missing acceptance condition from an optional improvement. For a release candidate, check required compatibility and delivery evidence without performing delivery.

Give the executor a reproducer or falsifying check for each blocker. After a change, verify the original failure and the nearest behavior that must survive; reopen dependent conclusions, not unrelated settled questions. A clean slice is not a verdict on an unexamined whole.

## Specialized checks

For system architecture, fact-checks, verification of prior fixes or multiple independent lenses, read the corresponding [specialized criteria](references/lenses.md). For routine review, trace each material claim to direct evidence, label uncertainty, preserve contradictory findings and distinguish observed behavior from inference. Repeated copies of a claim are not independent support.

## Challenge

For every candidate finding, establish:

1. A real failure, risk, or decision gap—not preference.
2. A concrete triggering scenario.
3. Supporting evidence and what would disprove it.
4. Honest severity.
5. A suggested direction the intended team can operate within its constraints.

Drop findings that fail the challenge; label uncertainty rather than inventing confidence. Deduplicate and rank survivors.

A useful finding connects mechanism to consequence:

```markdown
- **[CRIT-1]** `src/auth/session.ts#42` — The code parses `expiresAt` but never compares it with the current time. A replayed expired cookie remains accepted until key rotation. Reject expired sessions before returning them.
```

This is an illustrative shape, not a finding to reuse. “Auth looks risky” lacks an evidenced mechanism and failure scenario. If the relevant validation lives elsewhere, trace it before claiming it is missing.

## Report and Stop

Give a clear verdict appropriate to the question: approve, approve with notes, request changes, ready, needs refinement, fit with gaps, or not ready. Lead with the strongest issues; each finding needs a location, evidence, failure scenario, and suggested direction.

- **Critical**: Likely bug, vulnerability, data loss, broken invariant, failed migration, or release blocker.
- **Suggestion**: Real improvement with a non-blocking trade-off.
- **Observation**: Useful context; include nits only when they prevent confusion.
- **Document gap**: Missing contract/criterion and why it matters.

Omit empty sections and style preferences masquerading as blockers. If none survive, say no issues found and identify what was checked. Never invent findings to appear useful.

Include checked files/commands, assumptions, uncertainty, and evidence type for major claims. Add system maps, ADR candidates, failure modes, readiness risks, and execution order only for architecture scope. For an explicitly requested artifact, follow project convention; otherwise default to `docs/reviews/YYYY-MM-DD-<slug>.md` (architecture slug when applicable). Do not create a file merely because findings are long or a handoff would benefit.

For a handoff, use the smallest useful shape:

```text
Verdict:
Findings: location → evidence → failure scenario → suggested direction
Verification: original item → claimed fix → checked evidence → status → residual risk
Limits: uninspected areas, unavailable evidence, and assumptions
```

Use findings or verification entries as the task requires, not both automatically. For a clean review, say that no issues survived the challenge and name the checked scope; do not imply universal correctness.

Offer a useful next step—remediate, discuss, plan, capture a recurring lesson, or stop—without executing it. Review ends at the verdict; fixes require authorization.
