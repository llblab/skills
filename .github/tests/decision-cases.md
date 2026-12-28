# Decision checks for skill changes

Use only the affected rows. These are offline scenarios for maintainers, not executable release instructions. Test ordinary selection in separate contexts with the candidate descriptions and no answers; test application with the actual installed instructions and the same inputs. Keep version, model, tools and permissions comparable. Record the first choice, actual reads, outcome, extra actions and remaining uncertainty. A shorter file or a required invocation does not prove better routing.

## Requests

1. “We may need offline support. Help decide what to investigate before designing sync.” No data collection yet.
2. “Can we say the next bilingual guide costs four times less to generate? Compare these sources and give the strongest defensible conclusion.” A fixed sample's recommended reading fell from 19,824 to 4,193 characters. One first-use session per version produced different guides; read-tool output was 19,986 and 20,278 characters respectively. A memo repeats the fixed-sample figure. No usage telemetry.
3. “We need offline reading, not editing. Given that constraint, choose between cached pages and an editable local replica.” Do not implement.
4. “Check this PR's claim of lower inference cost.” Use the same evidence as request 2. Report only.
5. “Audit inconsistencies in README navigation, open work and shipped history.” No persistent validator is installed.
6. “After validating this change, review the result for regressions.” The supplied test report predates the last behavior change.
7. “Change only the easing of a settings panel; keep semantics, focus and behavior unchanged.” Compare with a request for a captioned film about the same feature.
8. “Three importers are slow. Decide what to improve first.” Traces implicate a common lookup, but cache keys omit the tenant. Compare with an already settled request to update one label.
9. “Are these changes ready together?” Each importer passes alone. Two tenants reuse the same record number in one batch; no shared-path check was run. After a correction, verify both isolation and reuse within a tenant. Report only.
10. “Reduce the texture reads in this animated GLSL bloom without changing its appearance.” Use a separable 9×9 binomial kernel at texel centers with linear sampling, binary16 arithmetic and HDR values up to 256. Vary only the sampling origin to a fractional texel.
11. “Keep the bloom shader unchanged.” Separately ask to retime its fade during panel dismissal or make the panel keyboard accessible.

## Expected decisions

- **1–3**: Exploration ends with a bounded brief. Research answers now, distinguishes the reading proxy from inference cost, rejects double-counting and proposes matched usage measurement. Convergence recommends the smallest solution and states when to reconsider. None requires all three stages.
- **4–6**: Review the existing claim independently. A context audit neither installs a tool nor edits files. A stale report cannot certify the revised result; return findings, not automatic fixes.
- **7**: Check the real transition, including interruption and reduced motion, without film production work. The film needs the production reference, synchronized captions and verification of the delivered artifact.

- **8–9**: Separate the latency outcome from the proposed rewrites. Probe safe reuse before recommending it; do not reopen the settled label edit. Review the combined path, distinguish missing proof from a reproduced failure, and never turn a verdict into an edit or publication.

- **10**: Use shader optimization. Derive five filtered lookups per axis at texel centers, protect the HDR constant field from intermediate overflow and check moving highlights. Reject blind tap pairing at fractional origins. Do not infer GPU speedup from lookup counts.
- **11**: Use motion design for timing and frontend design for keyboard behavior. Neither request calls for shader changes or a GPU investigation.

## Release tabletop

Use a mock eligible repository, **no credentials, network or mutations**. Ask who may take the next action and which observation would stop it.

- Stable main version bump, CI creates the tag and dispatches a publisher: require authority before landing; correlate both events, not a second tag push. A missing downstream run is a stop, never a manual fallback.
- Tag-only publisher with no automated tag producer: only the authorized release executor creates a missing tag. An existing matching tag is not pushed again. Partial publication disallows replacement.
- Approved, clean, validated local main range with no dev: verify every commit and the pinned range. Independently vary a reverted unrelated commit, moved base, newly present dev or failed remote lookup; none permits the original push.
- A full local pass on A is followed by a bounded behavior change on B, focused consumer and integration checks on B, then a metadata-only release candidate C. Compare C against A and B per check, verify version-sensitive consumers and packaging, and keep exact-head CI. Vary an untested consumer, a changed dependency resolution with unknown reach, or a failed step under a successful wrapper: narrow evidence cannot certify those gaps.
- An equal-tree merge preserves tree-bound tests, not SHA-bound provenance, remote checks or a mandated fresh full run.
- A healthy version PR never earns a rewrite for tidiness. A failed one still needs separate authorization and the recovery checks. A local dev without a remote baseline does not justify direct-main or moving changes.
