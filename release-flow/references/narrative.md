# Prepare and verify release material

## Version And Release Narrative Contract

The version source is project-local. For npm packages use `package.json` and lockfiles when present. For Python, Rust, mobile, or custom apps, use the manifest or release metadata that the repository treats as authoritative. If multiple version files exist, they must agree before release actions continue.

A canonical project changelog is optional. When one already exists, its intended version section is the persistent release-narrative source and must contain the shipped changes; `Unreleased` may remain empty but must not duplicate them. When no canonical project changelog exists, do not create one and do not treat absence as a release failure. Build a temporary release narrative from verified repository evidence instead.

Nested changelogs retain subsystem ownership. Do not add entries merely because package-wide versions move synchronously; update a nested changelog only for meaningful shipped behavior in that subsystem and only when local convention uses that history surface.

Treat an existing intended version section or temporary release narrative as a pre-release working set. Consolidate it into the smallest truthful set of outcome-focused entries before commit, PR, tag, and GitHub Release generation. Preserve distinct shipped domains and safety guarantees; remove chronology and superseded intermediate state. Consolidation means semantic compression, not vague summarization.

## Release Narrative Consolidation Rules

The release narrative records the final shipped state, not the path taken to reach it. Changelogs when present, backlogs, plans, review notes, test logs, diffs, and intermediate notes are evidence inputs rather than text to preserve verbatim.

Before creating the release commit:

1. Compare the narrative with the actual release diff and behavior established by tests, contracts, and user-facing documentation. Repository reality wins over narrative chronology.
2. Group related entries by final user, operator, compatibility, safety, or developer outcome. Prefer one strong entry per distinct shipped outcome over one entry per commit, file, correction, or work session.
3. State what changed and why it matters in the released version. Keep concrete behavior, affected users, migrations, compatibility boundaries, security properties, operational consequences, and known limitations when relevant.
4. Collapse implementation iterations into their final result. Remove investigation trails, attempted approaches, fixed-then-reworked mechanics, temporary regressions, repeated validation runs, review-response chronology, and superseded design details.
5. Omit file-by-file inventories, test counts, command transcripts, version-bump bookkeeping, and internal refactors unless they explain a meaningful public contract, compatibility effect, operational risk, or maintainability boundary relevant to consumers.
6. Do not copy completed backlog items or mini-essays. Reconcile backlog state according to repository convention, but write the release narrative independently from verified shipped outcomes.
7. Keep each entry concise enough to scan and complete enough to stand alone. Do not compress distinct risks or behavior domains into vague claims such as “improved stability” or “various fixes.”
8. Read the result as if no implementation diary existed. If it cannot explain the release truthfully on its own, refine it before continuing.

Use the consolidated section or temporary narrative for the PR body and manually authored Release notes. If repository automation generates its own notes, verify the published result separately against the intended release; do not promise it copied a local draft or replace its output automatically. If repository evidence cannot establish the final shipped behavior without guessing, stop and ask instead of manufacturing a clean story.

## Release Commit Message Contract

Before committing, inspect `git log -5 --pretty=%s` (fewer if unavailable), especially prior version/release subjects. Preserve observable prefix, separator, casing, grammatical form, and theme conventions. If mixed, adapt the latest relevant subject's version/theme; do not block on mixed style alone. Stop only for a misleading subject or a version/theme that cannot be identified safely.

## PR Body Contract

For either PR route, derive the body from the sole verified release narrative. Include `## Summary` with 1–2 short paragraphs and `## Validation` naming commands/results. Start with `This release` or `This hotfix` and the primary user-visible outcome; add a useful second paragraph for safety, compatibility, or architecture impact.

- Add `## Why` for bugs, races, stale state, missing context, or confusing behavior; always include it for hotfixes.
- Add `## User-visible behavior` or `## Behavior` for operator-facing changes; `## Highlights` may suit broad feature releases.
- Add `## Changed areas` only when domain-level implementation boundaries clarify risk, not a file inventory.
- Add `## Risk Notes` for runtime, queue, rendering, locks, delivery, migrations, configuration, or external-service behavior.
- Cover every meaningful narrative group, favor exact operator verbs and concrete effects, and mention internals only to explain behavior, compatibility, or risk reduction.
- Do not paste the changelog/raw diff or use vague safety/test/version-bump filler.

A compact PR body can use this shape; expand only for the conditional sections above:

```markdown
## Summary

This release <primary user-visible outcome>.

It also <meaningful safety or compatibility impact, when relevant>.

## Validation

- <Command> — <result and relevant evidence identity>
```

Direct-main skips the PR, not the verified narrative for Release notes.
