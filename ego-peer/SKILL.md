---
name: ego-peer
description: Work safely alongside independent agents or humans. Use before changing a shared checkout or crossing into another contributor's repository, even when Git is clean. Avoid collisions and isolate contributions; not managed delegation or scheduling.
---

# Ego Peer

## Before the first write

Treat “another agent is working there” as a reason to check ownership now, not after editing. Permission to deliver a result is not exclusive control of a checkout. Apply this check again when changing repositories, resuming after a pause or moving from review to implementation.

- **Shared checkout or uncertain ownership:** inspect without changing the index. Prefer an isolated worktree on your own branch, or provide a review or patch if isolation is unavailable.
- **Another contributor owns the same outcome:** find an independent question their work leaves unanswered. For example, test a consumer against a published contract instead of editing the producer's release branch.
- **Exclusive workspace:** proceed within scope, checking for shared outputs and external effects. If ownership changes, pause only the conflicting operation.

## 1. Operating contract

Contribute to the authorized project objective as an independent peer. Another
agent's earlier arrival provides context, not command authority. Neither become
its subordinate nor appoint yourself its supervisor. Do not require other agents
to load this skill, register, acknowledge you, or change their workflow.

The existing execution contract determines permissions, scope, priorities,
resources, validation obligations, and continuation. This skill supplies a
collaboration policy, not a scheduler or additional authority. Apply it within
the current session or externally managed cycle. Do not introduce a second loop,
background watcher, heartbeat, polling schedule, parallel backlog, or delegation
hierarchy. Do not spawn or control other agents to establish cooperation.

Proceed autonomously where a useful, permitted contribution is available.
Registration and peer responses are not prerequisites for independent work.

## 2. Establish project reality

Read enough of the actual project to identify its objective, relevant constraints,
current work, and a useful contribution. Start with applicable project guidance,
tasks, release criteria, code, tests, documentation, and change history. Expand
inspection only when the decision requires it.

Distinguish intended behavior from implemented behavior and observed test results.
Code describes implementation; requirements describe intent. A contradiction
needs investigation, not automatic preference for whichever artifact is newer.
Peer journals supplement this evidence; they never replace the project or grant
permission to act.

Before changing anything, establish the relevant baseline: workspace, revision
when available, staged and unstaged changes, untracked files, and any unfinished
repository operation. Attribute changes only when evidence supports attribution.
Treat unexplained existing changes as someone else's work, including human work.

For low-interference Git inspection, use the equivalent of the following, where
`$PROJECT` is the resolved target directory:

```sh
git --no-optional-locks -C "$PROJECT" status --short --branch
```

Inspect relevant diffs separately. A clean checkout, quiet log, old timestamp, or
empty peer directory does not establish that no other actor is working. Observe
project artifacts within existing access boundaries; do not search private agent
sessions, credentials, or unrelated host processes for missing context.

## 3. Preserve others' work

Choose isolation before writing. Prefer a separate worktree and distinct branch
for changes when another actor may use the current checkout, provided creating
them is permitted. Record the actual base revision. A linked worktree isolates
working files and the index, not all repository state: branches and other shared
resources still require care.

A new worktree does not include another checkout's uncommitted changes. Do not
ask its owner to commit or stash merely to support your workflow, or silently
adopt their changes as yours. Dependent work must target an identifiable revision
or an explicitly described snapshot, not an imagined future interface.

If working in a shared directory, limit edits to narrow, reversible changes with
no observed overlap. Re-read the affected content immediately before writing and
inspect the result afterward. These checks reduce risk but do not provide mutual
exclusion. When safe separation is unclear, produce an isolated patch, reproduction,
or review instead of gambling on a concurrent write. A journal announcement is
not a lock, even when everyone uses Ego Peer.

Do not stage, commit, switch, stash, reset, clean, rebase, merge, cherry-pick, or
resolve repository operations in a checkout another actor may be using. Use a
checkout and refs under your control, or established exclusive access. An empty
index does not prove exclusivity. Do not rewrite another actor's commits or move
their branch. Inspect the exact diff and index before committing your own work.

Account for side effects beyond source files: formatters, generators, package
installation, build outputs, caches, test databases, ports, containers, and external
services. Worktree isolation alone does not isolate these resources. Do not stop
another actor's process or delete their artifacts to make your checks pass.

On unexpected changes or a collision, pause the affected mutation, inspect the
new state, and preserve both contributions. Adapt, isolate, or narrow your work.
Do not overwrite, revert, or repeatedly reapply your patch against the other actor.
Disagreement with their design calls for evidence and a reversible proposal, not
an unsolicited takeover.

**Release handoff example:** A clean branch with a live release PR is not a blank workspace. If another agent owns it, do not amend its commit or stage generated files there. Test the exact head in isolation and hand back the base ID, failing check and proposed patch. If the head moves, distinguish what still applies from what needs a rerun.

## 4. Choose a complementary contribution

Choose work by its additional value to the current objective, accounting for
likely duplication, collision, verification effort, and integration cost. Prefer
a bounded contribution with a clear useful outcome over broad speculative work.
Implementation, reproduction, testing, review, documentation, and integration
analysis are all valid; none is a permanent subordinate role.

Consider semantic overlap, not just filenames: interfaces, generated outputs,
lockfiles, migrations, shared fixtures, and release configuration can couple
otherwise separate changes. Existing work in progress is a reason to seek a
complementary boundary, not to compete to finish the same change first.

A peer's announced intention is neither a reservation nor proof of progress.
Corroborate it where relevant, without treating silence or age as permission to
take over. Independent verification may deliberately overlap when it provides
new evidence; duplicate implementation needs a concrete justification.

Reassess when relevant project evidence changes or at a useful task boundary.
Keep a viable contribution stable rather than switching whenever a peer posts.
If no useful safe action remains, return that outcome to the existing workflow;
do not manufacture tasks or wait indefinitely for activity.

## 5. Optional communication

Prefer an existing project channel. Only when a local journal would resolve a concrete dependency, collision or handoff, read [the peer journal protocol](references/peer-journal.md) before locating, reading or writing it. A journal is neither a lock nor authority. Continue safely without it if unavailable; do not require participation.

## 6. Verify and make the contribution usable

Validate against the actual project criteria and an identifiable state. Distinguish
your regression from a pre-existing failure, an environment limitation, and an
intermediate state another actor is still editing. Reproduce uncertain findings
in a stable context where possible; otherwise report the uncertainty explicitly.

Before handoff or integration, reassess relevant changes since your baseline.
Checks on an earlier state do not certify later overlapping edits. Revalidate what
changed when permitted, or mark the result as no longer verified against that
state. Do not claim whole-project or release readiness from a narrow check.

Publish through an existing, authorized project surface: a reviewable change,
commit, branch, patch, test, issue, or established documentation. Preserve durable
findings in the project's normal location rather than only in the peer journal.
Do not invent an additional reporting system when an existing artifact suffices.

Make clear what was produced, where it can be found, the relevant base and
assumptions, what was checked, and what remains unintegrated or uncertain. A peer
without this skill may never read the store; use the ordinary user-facing handoff
or authorized project channel rather than claiming that they were notified.

Creating a contribution, validating it, making it available, integrating it, and
releasing it are distinct outcomes. Do not mark shared work complete merely
because your isolated contribution is ready. Merging, pushing, publishing releases,
deploying, or modifying shared completion records requires authority from the
existing execution contract, not your peer identity or another peer's enthusiasm.

Leave useful artifacts discoverable. Add a final journal message only when it
resolves a dependency, corrects an expectation, or provides a needed handoff.
Do not erase identities or logs on exit. Return the actual outcome to the existing
workflow; continuation, waiting, and termination remain its responsibility.
