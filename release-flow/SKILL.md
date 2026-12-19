---
name: release-flow
description: Run an explicitly authorized GitHub release as ADMIN. Resolve branch, tag and publication owners, then verify GitHub and npm. Not release-readiness review, feature integration or generic Git work.
---

# Release Flow

A release starts at the **first action that can trigger publication**, not necessarily at a tag push. Check the user requested the actual external effects first. Readiness, a local version bump and permission to commit are not permission to release. Never create a changelog.

## Eligibility Boundary

Establish eligibility before route selection or mutation. Stop further release actions on an unmet gate, failed required check, ambiguity, or unverifiable state; report completed actions and the exact blocker. Fix validation failures only when safe within release scope. No implicit route, executor, or recovery fallback is permitted.

1. Require `origin` on `github.com`, active GitHub CLI authentication, and the user identity from `gh api user --jq .login`. Auth, network, host, or repository-resolution failure means unknown eligibility; stop. Non-GitHub and merge-request workflows are out of scope.
2. Inspect `gh repo view --json nameWithOwner,owner,isFork,viewerPermission`. Require repository-scoped `ADMIN` plus explicit release intent. `WRITE`/`MAINTAIN` is insufficient; owner-login equality, organization classification, or another maintainership attestation is unnecessary.
3. Require a non-fork or explicit current-conversation classification as an independently maintained historical fork with its own release line. `isFork` is topology, not permission; age, divergence, package identity, prior releases, and permission cannot classify the workflow. Stop for an unclassified or contribution fork; record independent-fork classification in final evidence.
4. Operate only from `main`, long-lived `dev`, or a dedicated version branch exactly matching the intended manifest/changelog version: bare SemVer, `v<semver>`, or `release/<semver>`. Naming alone cannot promote feature, staging, or arbitrary integration work. Dev/version PR actions run from their selected source branch.

No automatic override applies; ineligible repositories need a project-specific release process.

## Route Selection

Select before staging, committing, pushing, PRs, tags, Releases, publication, or release-file edits:

1. Confirm `origin` and the current branch. A current dedicated version branch matching the intended version selects **version PR**, before `dev` detection: it owns the prepared tree.
2. Otherwise query local `dev` with `git show-ref --verify refs/heads/dev`. Presence selects **dev PR**; remote detection cannot relax it.
3. Only if neither applies, query `origin` directly: `git ls-remote --exit-code --heads origin refs/heads/dev`. Missing/stale tracking refs do not prove absence. Exit `0` with the ref means presence (**dev PR**); exit `2` with no match means authoritative absence (**direct-main**). Auth, authorization, network, resolution, or other failures mean unknown; stop, never infer direct-main.

Keep exactly that route throughout. Branch changes, inconvenience, conflicts, failed checks, and failed PR actions never authorize fallback.

Before the hard gate, read the selected route only:

- **Version PR:** [one-parent squash and merge](references/version-pr.md). Require separate explicit rewrite approval and a lease pinned to the recorded OID. Never rewrite a healthy open PR. For an already blocked version PR only, stop for [separate correction authorization and checks](references/blocked-pr.md).
- **Dev PR:** [baseline and merge](references/dev-pr.md). Only uncommitted release work on main can use [explicit wrong-branch recovery](references/transfer.md). Committed work on the wrong branch requires a separate owner decision. Never infer permission to transfer, rebase or change routes.
- **Direct-main:** only when authoritative checks confirm that both local `dev` and `origin/dev` are absent and the prepared release work is already on `main`.

A prior direct-main release, a small hotfix, urgency, PR inconvenience, branch protection failure, merge conflict, or failing checks does not permit direct-main while `dev` exists. If repository policy requires an exception despite an existing `dev`, stop and hand the request back as an out-of-scope owner decision before changing repository or release state.

For direct-main, fetch `origin/main`. Normal preparation requires local HEAD to match that base before creating the release commit. Unpushed commits block this path. Only for an explicitly requested, already committed release candidate, read and enforce the [prepared-main checks](references/prepared-main.md) instead. Stop on missing refs, fetch failure, mixed work or divergence. Never automatically merge, pull, reset or rebase to qualify.

## Automation ownership

Before changing any release state, inspect the repository policy and actual workflow definitions, including relevant defaults, conditions, reusable workflows and dispatches. Trace the selected route from source push or PR merge through **tag creation → publisher launch → GitHub Release and registry**. Inspect both the current triggering definitions and intended release tree. Recheck the committed definitions and trigger conditions immediately before the first irreversible action and before any manual tag. Stop on material drift.

- For each effect, identify the single executor, event, ref, expected commit, workflow path and required authority. Separate tag ownership from publication ownership; GitHub and npm can have different owners. Documentation, commented code, tag validation or artifact uploads alone do not prove ownership. Conflicting, conditional-but-unresolved or unknown owners block the trigger; never guess manual ownership.
- Check branch and path filters, previous and intended versions, lockfile agreement, stable/prerelease rules and whether the push or merge itself releases. If it does, complete **all** publication preflights and secure authorization **before that push or merge**. Do not rely on being able to stop after it.
- Example: a version increase pushed to main starts a preparation workflow which tags the exact commit and dispatches a publisher at the tag. Observe the main `push` and the publisher's `workflow_dispatch` separately. A tag pushed with the workflow token may produce no tag-push run. Neither push another tag nor dispatch a second publisher.
- For a manual tag with a tag-triggered publisher, correlate the publisher to the actual tag `push`. For fully manual publication, prove the absence of an automation owner for each manual effect first. Non-npm registry publication requires a project-specific process.

Before the hard gate for any automated npm publication:

- Require a project-owned `package.json` with a package name and no `private: true`.
- Query `npm view <package-name> version`. Treat only an explicit npm not-found response as package absence; authentication, authorization, network, registry-resolution, and other failures are unknown states.
- Require the package to already exist and the intended version to be newer than the published version. Stop before any release action when either condition fails; triggering repository automation does not override the rule that this skill never publishes a new or non-newer package.
- Verify from workflow semantics that the intended trigger would publish that package and version. Stop when package selection, version derivation, registry target, or publication conditions remain ambiguous.

## Hard Gate

First inspect `git status --short --branch`, the release diff, remote state and [version sources](references/narrative.md#version-and-release-narrative-contract). Stop for unrelated changes, unfinished Git operations or uncertain ownership. Check for an existing tag or publication before triggering automation; conflicting identity or prior consumption blocks a fresh release. Run release actions only when all criteria are true:

1. Repository eligibility, authenticated `ADMIN` permission, and explicit release intent were verified without ambiguity.
2. Route selection completed without ambiguity.
3. The current branch matches the selected route: the exact dedicated version branch for the version PR route, `dev` for the dev PR route, or `main` for the direct-main route.
4. Baseline alignment passes for the selected PR route: the version branch satisfies the strict `origin/main` ancestry contract before its one-parent squash, or `dev` satisfies committed-tree equality, content-neutral merge-wrapper equivalence, or `origin/main` ancestry. Commit-count-only topology never proves alignment.
5. Every trigger and owner above is verified, including tag creation, and all applicable preflights pass.
6. Dev or ordinary direct-main has intentional uncommitted release files. An already committed direct-main candidate must pass the separate range and approval checks. A version branch requires the complete validated prepared tree and explicit source-history rewrite approval before the pre-PR squash.
7. The package or application version is already bumped to the intended release version.
8. The user explicitly asked to run the release flow, including its external actions such as pushing, opening and merging a PR when applicable, tagging, creating a GitHub Release, or publishing.

If any criterion fails, reject the flow and stop. Do not stage, commit, push, create PRs, merge, tag, create a GitHub Release, publish, or modify release files.

## Prepare once

After the hard gate passes, carry out the applicable steps below. For an already committed direct-main candidate, verify steps 1–4 against the entire reviewed range without edits, skip 5–7 and use only its pinned push procedure.

1. Detect whether the repository already owns a canonical project-level changelog, normally at the root or at a documented release-history path; a nested subsystem changelog does not become the package release source merely because it exists. If a canonical changelog exists, read only the intended version section and any `Unreleased` section, beginning with the first 50 lines and expanding to section boundaries as needed. Otherwise record its absence and use the contract's temporary-narrative path. The same contract owns when subsystem history needs an update.
2. Inspect the actual release diff. For a version PR route, compare the complete version-branch tree with `origin/main` before and after the squash. For a dev PR route, compare `dev` with the `main` PR base and include staged/unstaged release files. For ordinary direct-main, inspect staged/unstaged changes against verified `main`. Apply the [consolidation rules](references/narrative.md#release-narrative-consolidation-rules) to this evidence. When a canonical changelog exists, edit only its intended section without rewriting older history; otherwise create only temporary release notes.
3. Confirm release-note freshness. When a canonical changelog exists, its intended version section must describe the release and must not leave the same shipped changes under `Unreleased`; stop if the section is missing, ambiguous, or conflicts with diff evidence. When no canonical changelog exists, its absence is not a blocker; instead verify that the temporary release narrative covers every meaningful shipped outcome. In either case, stop if safe consolidation would require guessing which behavior ships.
4. Run the smallest meaningful validation, preferring the project release command; stop on failure that cannot be fixed safely in release scope. Record subject/environment under [Validation Evidence Identity](#validation-evidence-identity) for later reuse.
5. Stage only intentional release files and apply the [commit rules](references/narrative.md#release-commit-message-contract) before any release commit is written.
6. On a version PR route, complete all release files first and then execute the [dedicated pre-PR squash](references/version-pr.md#dedicated-version-branch-pre-pr-squash); do not create a preliminary PR or a second release commit.
7. Create exactly one release commit. On a version PR route, use the one-parent commit already produced by the pre-PR squash; on dev/direct-main, create the normal release commit.

Before any push or merge, recheck the selected route, authorization, intended remote base, exact prepared tree and automation assumptions. Stop on drift. Continue only through the selected route. For either PR, follow its linked instructions, use the [PR body contract](references/narrative.md#pr-body-contract) and verify all required checks against the exact head before merge. For ordinary direct-main:

1. Reconfirm immediately before push that local `dev` and `origin/dev` remain absent. Stop if either now exists or the remote check fails.
2. Push the release commit from local `main` to `origin/main` without creating a pull request.
3. Verify that `origin/main` resolves to the pushed local `main` commit.

## Observe and verify

1. Confirm local and remote main identify the exact released commit and intended version. A moving main, unknown remote state or mismatched tree is a stop, never permission to tag the latest tip.
2. **Automated tag:** observe the owning workflow, never create, push, replace or dispatch on its behalf. **Manual tag:** inspect local and remote `v<version>` first. Only create a missing tag at the verified commit and push it once if absent remotely. Reuse an existing matching remote tag without another push. Verify the remote tag's peeled commit in either case. Stop on any mismatch; only [exceptional unpublished tag recovery](references/replace-tag.md) can permit replacement. Never move a published or consumed tag.
3. Correlate each expected run to its actual workflow, event, ref, released SHA and run/attempt, including downstream dispatches. Allow bounded registration time. Watch every owner to terminal success and check its actual output. If a run fails, cannot be correlated, is missing or has partial effects, report known state and stop. No competing manual run, automatic retry or fallback. Reconcile interrupted observers against the original operation and destination.
4. Follow [publication checks and authorized manual steps](references/publication.md). A tag alone is not delivery. Require one matching published GitHub Release and every applicable registry result or a justified skip. After merge or publication, use a new reviewed correction rather than cleaning history.

## Compact CI observation

Bound output **before** it reaches model context. For PR checks and workflow runs, capture or discard periodic watch output locally; even `gh run watch --compact` repeats the matrix. Preserve the observer exit status separately. At completion query GitHub once for the exact revision, run/attempt, conclusion, counts and a bounded list of unsuccessful job names and IDs. Keep full logs at the source. Retrieve only relevant failing excerpts on demand. A stopped observer is not a failed workflow; reconcile before retrying. Report changed outcomes, not refreshes or lists of passing jobs.

## Validation Evidence Identity

1. Before expected topology changes, record expensive successful checks' subjects: exact tree OID for source, artifact digest for artifact/network checks, and relevant lock/toolchain/environment identities.
2. Determine sensitivity to commit SHA/parent, branch, tag, signature, timestamp, remote state, credentials, or other non-tree conditions; inspect the validation owner when unclear.
3. Reuse only when the active contract and every relevant input/condition remain equivalent. Exact tree equality preserves tree-bound build, test, lint, benchmark, and generated-artifact evidence. Squash, rebase, amend, wrapper removal, or branch rename alone never justify an expensive tree-bound rerun.
4. Rerun only invalidated commit/ref-sensitive layers. Full reruns require a changed tree, changed relevant environment authority, expired external evidence, failed/incomplete prior run, or materially unknown sensitivity after inspection.
5. Report reused evidence, original subject, equivalence proof, and narrow post-operation checks. Honor explicit repository topology-stage freshness policy despite equivalence; when revising such policy, name its commit/ref-sensitive or freshness boundary.

## Final Report

Report:

- Commit hash
- Eligibility evidence: GitHub repository, authenticated account, `ADMIN` permission, explicit release request, fork topology, and—when applicable—the independent-fork workflow classification
- Selected route and branch-detection evidence
- Release narrative: canonical section or verified temporary notes when absent; identify automation-generated release text separately
- Version-route squash evidence when applicable: baseline/source old/new OIDs, local archive ref, index-derived prepared-tree OID, final tree equality, one-parent topology, exact force-with-lease result, post-merge main topology, and reused-validation subject/equivalence evidence
- Wrong-branch transfer, branch-alignment, stash cleanup, and any approved rebase/force-with-lease result when recovery ran
- PR URL, checks result, and merge status for either PR route; `Not applicable — direct-main route` otherwise
- `main` version confirmation
- Tag owner, trigger, verified target and push or reuse result
- Repository release-automation classification and, for every owner, the workflow/run URL, responsibility, correlation evidence, and terminal result
- GitHub Release URL and published/prerelease/latest state
- Registry applicability and npm package existence/version check
- Publish result or publish skip reason
