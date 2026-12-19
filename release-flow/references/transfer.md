# Transfer intentional release changes to dev

## Wrong-Branch Recovery

Use this recovery only when the dev PR route was selected, the current branch is `main`, and all uncommitted changes are confirmed as intentional release work. Never use it for a version PR route or from a feature, staging, detached-HEAD, conflicted, rebasing, merging, or cherry-picking state.

Before moving changes, verify both remote baselines exist and main has no unpushed release commits. Otherwise stop for separate preparation. Ask for explicit confirmation because the operation changes the worktree and may expose branch divergence. Then use the smallest reversible sequence:

1. Reject mixed unrelated work, unresolved conflicts, dirty submodules, or untracked files that should not enter the release.
2. Save tracked and intended untracked changes in one uniquely named stash with `--include-untracked`. Use `git stash apply`, not `pop`, so the recovery copy remains available until transfer verification completes.
3. Fetch and recheck `origin/main` and `origin/dev`. Stop on missing refs, changed baselines, authentication, network, repository-resolution or fetch failure. Preserve the stash on any interruption.
4. Switch to local `dev`, or create it to track `origin/dev` when only the remote branch exists.
5. Bring local `dev` to `origin/dev` only with a fast-forward. Stop if local and remote `dev` have diverged; do not discard either history.
6. Compare the committed tree ids before ancestry:
   - If `dev^{tree}` equals `origin/main^{tree}`, keep `dev` unchanged. This is the normal GitHub PR merge topology where `main` contains the merged dev commit plus a merge commit but no newer code; do not fast-forward merge-only history back into `dev`.
   - Otherwise, if one direct parent of `origin/main` is an ancestor of `dev` and that parent tree equals `origin/main^{tree}`, keep `dev` unchanged. The latest main commit is a content-neutral PR merge wrapper around a baseline already contained in the continuing dev line.
   - Otherwise, if `origin/main` is already an ancestor of `dev`, keep `dev` unchanged.
   - Otherwise, if `dev` is an ancestor of `origin/main`, fast-forward `dev` to `origin/main` because the content genuinely differs.
   - If both branches contain unique commits and neither equivalence rule applies, classify them as diverged. Do not rebase automatically.
7. For diverged branches, report the commit ranges and ask separately before rebasing `dev` onto `origin/main`. Create a temporary backup ref first. Never force-push rewritten `dev` history as an implicit part of release approval; require separate explicit authorization and use only `--force-with-lease` if approved.
8. Apply the saved stash with index state preserved. Stop on conflicts, leave the stash intact, and report recovery instructions rather than attempting broad conflict resolution.
9. Verify that the transferred diff matches the saved release work and that no unrelated files appeared. Continue only when the worktree now represents the intended release on `dev`.
10. Keep the stash until the release commit contains the verified transferred changes. Then drop only that exact recovery stash.

After successful recovery, re-enter the normal hard gate on `dev`. Recovery never permits direct-main and never counts as authorization for rebase, force-push, or conflict resolution.

Recheck [baseline alignment](dev-pr.md) and the [shared gates](../SKILL.md#hard-gate) after transfer.
