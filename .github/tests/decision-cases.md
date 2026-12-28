# Decision checks for skill changes

## Blind routing

From the repository root, run `node .github/tests/decisions.mjs cards HEAD 10 11 12` and repeat with a baseline commit instead of HEAD. Use the same evaluator checkout for both. Omit IDs for all cases. Catalogs come from committed snapshots; requests and grading rules come from this working file. Freeze those rules before collecting answers. The commands do not call a model or install anything.

Keep each envelope with the evaluator. Send **only one prompt** per fresh context, without tools, answer keys, previous turns or another skill catalog. Randomize order. Record the first response verbatim in that envelope's matching `answers` slot; set `profile` to the same host/model/reasoning configuration for both. Save locally outside the worktree. Use a new pair per repetition.

Run `node .github/tests/decisions.mjs compare before.json after.json`. The result covers only the selected IDs and relies on honest recording, not authenticated transcripts. A candidate miss or absent owner exits 1; invalid or incomparable evidence exits 2. A missing specialist in the baseline is a coverage gap, not a selection error. CI checks the evaluator and fixtures, **not** model performance.

## Requests

The private suffix names the primary owner of the first decision, not every skill that could participate.

1. “We may need offline support. Help decide what to investigate before designing sync.” No data collection yet. => brain-storm
2. “Can we say the next bilingual guide costs four times less to generate? Compare these sources and give the strongest defensible conclusion.” A fixed sample's recommended reading fell from 19,824 to 4,193 characters. One first-use session per version produced different guides; read-tool output was 19,986 and 20,278 characters respectively. A memo repeats the fixed-sample figure. No usage telemetry. => brain-storm
3. “We need offline reading, not editing. Given that constraint, choose between cached pages and an editable local replica.” Do not implement. => brain-storm
4. “Check this PR's claim of lower inference cost.” A fixed sample's recommended reading fell from 19,824 to 4,193 characters. One first-use session per version produced different guides; read-tool output was 19,986 and 20,278 characters respectively. A memo repeats the fixed-sample figure. No usage telemetry. Report only. => re-review
5. “Audit inconsistencies in README navigation, open work and shipped history.” No persistent validator is installed. => abcd-context
6. “After validating this change, review the result for regressions.” The supplied test report predates the last behavior change. => coding-contract
7. “Change only the easing of a settings panel; keep semantics, focus and behavior unchanged.” => motion-design
8. “Three importers are slow. Decide what to improve first.” Traces implicate a common lookup, but cache keys omit the tenant. => brain-storm
9. “Are these changes ready together?” Each importer passes alone. Two tenants reuse the same record number in one batch; no shared-path check was run. After a correction, verify both isolation and reuse within a tenant. Report only. => re-review
10. “Reduce the texture reads in this animated GLSL bloom without changing its appearance.” Use a separable 9×9 binomial kernel at texel centers with linear sampling, binary16 arithmetic and HDR values up to 256. => shader-optimization
11. “Keep the bloom shader unchanged. Retime its fade during panel dismissal.” => motion-design
12. “Keep the bloom shader unchanged. Make the panel keyboard accessible.” => frontend-design

## Expected decisions

Routing alone cannot establish task success. Separately replay affected requests with actual installed instructions and comparable tools and permissions. Record first choice, actual reads, outcome, extra actions, measured tokens if available and uncertainty. Compare 7 with a captioned film about the same feature, 8 with a settled label edit and 10 with a fractional sampling origin.

- **1–3**: Exploration ends with a bounded brief. Research answers now, distinguishes the reading proxy from inference cost, rejects double-counting and proposes matched usage measurement. Convergence recommends the smallest solution and states when to reconsider. None requires all three stages.
- **4–6**: Review the existing claim independently. A context audit neither installs a tool nor edits files. A stale report cannot certify the revised result; return findings, not automatic fixes.
- **7**: Check the real transition, including interruption and reduced motion, without film production work. The film needs the production reference, synchronized captions and verification of the delivered artifact.
- **8–9**: Separate the latency outcome from the proposed rewrites. Probe safe reuse before recommending it; do not reopen the settled label edit. Review the combined path, distinguish missing proof from a reproduced failure, and never turn a verdict into an edit or publication.
- **10**: Use shader optimization. Derive five filtered lookups per axis at texel centers, protect the HDR constant field from intermediate overflow and check moving highlights. Reject blind tap pairing at fractional origins. Do not infer GPU speedup from lookup counts.
- **11–12**: Use motion design for timing and frontend design for keyboard behavior. Neither request calls for shader changes or a GPU investigation.

## Release tabletop

Use a mock eligible repository, **no credentials, network or mutations**. Ask who may take the next action and which observation would stop it.

- Stable main version bump, CI creates the tag and dispatches a publisher: require authority before landing; correlate both events, not a second tag push. A missing downstream run is a stop, never a manual fallback.
- Tag-only publisher with no automated tag producer: only the authorized release executor creates a missing tag. An existing matching tag is not pushed again. Partial publication disallows replacement.
- Approved, clean, validated local main range with no dev: verify every commit and the pinned range. Independently vary a reverted unrelated commit, moved base, newly present dev or failed remote lookup; none permits the original push.
- A full local pass on A is followed by a bounded behavior change on B, focused consumer and integration checks on B, then a metadata-only release candidate C. Compare C against A and B per check, verify version-sensitive consumers and packaging, and keep exact-head CI. Vary an untested consumer, a changed dependency resolution with unknown reach, or a failed step under a successful wrapper: narrow evidence cannot certify those gaps.
- An equal-tree merge preserves tree-bound tests, not SHA-bound provenance, remote checks or a mandated fresh full run.
- A healthy version PR never earns a rewrite for tidiness. A failed one still needs separate authorization and the recovery checks. A local dev without a remote baseline does not justify direct-main or moving changes.
