# Long-lived dev branch

Read before the [hard gate](../SKILL.md#hard-gate). A local dev selects this route even if the remote branch is absent. If the remote baseline is missing or unknown, stop before any transfer or release action for separately authorized baseline setup. Never fall back to direct-main. For uncommitted release work on main only, see [transfer procedure](transfer.md); stop for separate preparation if any release commits are misplaced.

## PR Baseline Alignment

On the dev PR route, fetch `origin/main` and `origin/dev` before the hard gate, then distinguish commit topology from code state. Do not apply these equivalence rules to a dedicated version PR:

1. Require local `dev` to equal `origin/dev` unless the only difference is the intentional release commit created later in this flow. Stop on pre-existing local/remote `dev` divergence.
2. Compare the committed trees of `dev` and `origin/main` before interpreting ahead/behind counts. Identical tree ids mean the code and version baseline already match, even when GitHub's merge commit leaves `main` one or more commits ahead of its merged `dev` parent. Keep `dev` unchanged; do not fast-forward, merge, rebase, or stash merely to copy merge-only topology back into the source branch.
3. When the trees differ and `origin/main` is not an ancestor of `dev`, inspect the direct parents of `origin/main` before classifying divergence. If one direct parent is an ancestor of `dev` and that parent's tree equals `origin/main^{tree}`, classify `origin/main` as a content-neutral PR merge wrapper around a baseline already contained in `dev`. Keep `dev` unchanged: the source branch may correctly continue from the merged PR parent without copying GitHub's merge commit back after every release.
4. When neither tree equality nor content-neutral merge-wrapper equivalence applies:
   - If `origin/main` is an ancestor of `dev`, the release branch already contains the main baseline plus newer work.
   - If `dev` is an ancestor of `origin/main`, `dev` is genuinely behind in content and must be safely aligned before release work continues.
   - If both branches contain unique commits, stop and report divergence; do not infer equivalence from versions or commit counts.
5. Tree and merge-wrapper equivalence prove baseline content equivalence, not release readiness. Version, changelog, validation, worktree intent, and all other hard gates still apply.

## Deliver after the hard gate and release commit

1. Push `dev` to `origin/dev`.
2. Open a pull request from `dev` to `main`.
3. Build the PR body from the verified release narrative, using the consolidated canonical changelog section when one exists and the diff-derived temporary narrative otherwise.
4. Watch PR checks until they finish.
5. If all required checks pass, merge using the repository's established method. Prefer the repository default; if no convention is discoverable, use a normal merge commit rather than squash/rebase because it preserves the dev release commit and audit trail.
6. After merge, switch to `main` and pull the latest state.
