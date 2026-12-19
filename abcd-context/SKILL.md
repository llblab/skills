---
name: abcd-context
description: Audit project context or reconcile it after changes. Covers open work, durable rules, delivery history, README navigation and docs ownership. Audits are read-only unless repair is requested.
---

# ABCd Context

Keep project context truthful, separated, connected, and small enough to use. Treat `AGENTS.md`, `BACKLOG.md`, `CHANGELOG.md`, the README tree, and `/docs` as one context graph with distinct ownership.

## Select the mode before setup

- **Audit** (including a context review, consistency check or maintenance plan): inspect, validate and report. Do not repair files, mark tasks complete, install tools or change persistent settings. A request to identify drift is not a request to fix it.
- **Reconcile**: apply the scoped flow below after meaningful changes within authorized work (`POST_TASK`), or across the requested graph for explicit repair (`ON_REQUEST`). Skip routine chatter, trivial edits and tasks with no durable impact. An explicit audit still merits inspection.
- **Continuous attention** (`ALWAYS_ON`) requires explicit opt-in. It grants no new mutation or scheduling authority.

Respect host policy and narrower instructions. Use the existing validator or standalone CLI for an audit. For authorized reconciliation with pi-actors, reuse an active `abcd_context_validate`; otherwise check `actors_tool_register {}` and, when permitted and absent, ensure availability via `actors_tool_register name=abcd_context_validate from=abcd-context/validate-context`. Confirm `callable_now`. Diagnose conflicts, disabled or inactive tools and failed registrations; never implicitly overwrite or reactivate. Registration does not run validation.

## Context Model

- `README.md`: Human entrypoint, setup, usage, topology, and navigation.
- Subtree `README.md`: Local human entrypoint for a real subsystem, workspace, package, or tool.
- `AGENTS.md`: Durable protocol, constraints, conventions, architecture memory, and recurring operating rules.
- `BACKLOG.md`: Canonical remaining open, gated, or blocked work. Accepted aliases: `TODO.md`, `PLAN.md`, `ROADMAP.md` when project convention already owns them.
- `CHANGELOG.md`: Completed delivery and impact, unless the project already has another canonical shipped-history surface.
- `docs/README.md`: Documentation index.
- `docs/*`: Product, subsystem, architecture, operations, and contract documentation.

Detailed resolution, adaptation, consolidation, and overlay rules live in [`docs/protocols.md`](./docs/protocols.md). Templates live in [`docs/templates.md`](./docs/templates.md).

## Backlog ownership

Keep one-shot work flat. Group related items under a checkpoint only for a shared, independently verifiable integration boundary. Each item owns its remaining work and focused check; the checkpoint owns the aggregate exit condition, not a second plan. Keep external gates and genuine dependencies explicit. Close or narrow children as evidence changes; retire satisfied checkpoints into delivery history. The execution process decides scheduling and runs checks.

## Invariants

- **Single source of truth**: One authoritative home per fact; durable rules, open work, delivery history, and docs do not mirror state.
- **Reality before prose**: Inspect implementation, diff, plans, and conventions; documentation alone cannot establish completion.
- **Constraint-driven structure**: Add hierarchy only for discovered constraints; restructure inherited shape when it obscures truth.
- **Local convention compatibility**: Preserve stricter project overlays rather than copying their gates into this portable protocol.
- **Farmville guard**: Skip edits that preserve no durable wisdom, open-work truth, meaningful delivery, or discoverability. Silence is valid.

## POST_TASK Flow

Run one proportional reconciliation pass:

1. `Assess`: Did the task materially change behavior, architecture, public contracts, open-work truth, setup, topology, or reusable operating knowledge? If not, stop.
2. `Inspect`: Read the touched context surfaces, relevant diff, canonical plan, nearest README entrypoints, and existing shipped-history convention.
3. `Reconcile open work`: Close, narrow, split, retarget, defer, gate, or block affected backlog items so only real remaining work stays open.
4. `Route knowledge`:
   - Setup, usage, topology, navigation, ownership → nearest `README.md`.
   - Durable reusable constraint → `AGENTS.md`.
   - Remaining executable work → canonical backlog.
   - Meaningful completed outcome → `CHANGELOG.md` or established equivalent.
   - Product/subsystem/architecture contract → indexed `/docs` document.
5. `Consolidate and connect`: Merge duplicates, remove stale statements, preserve one authoritative home, update navigation, and keep docs index coverage honest.
6. `Validate`: When context files changed, run the project convention first, otherwise run `validate-context`. Review warnings rather than treating exit code alone as proof.
7. `Report`: Name changed context files, validation result, and any unresolved drift. If no update passed the Farmville guard, report that no context mutation was needed.

Use a light pass for small scoped changes. Use the full protocol in [`docs/protocols.md`](./docs/protocols.md) for broad context refactors, architecture changes, or multi-surface drift.

## ON_REQUEST Flow

Map canonical files and overlays, run automated validation and manually check claims against project reality. In an audit, report discrepancies with locations, evidence, uncertainty and recommended corrections, then stop. For explicit reconciliation, apply the POST_TASK flow across the requested graph, repair missing entrypoints, links, coverage and ownership, and revalidate. Restructure only where navigation or truth requires it.

## Mutation Rules

- Read the existing format before writing and match it when it remains honest.
- Prefer targeted reconciliation over broad rewrites.
- Use templates for new/empty files and as restructuring targets for drifted files, not as mandatory ceremony.
- Keep prose unwrapped unless project tooling requires wrapping.
- Prefer label bullets over definition tables.
- Do not create missing root files automatically when project convention is ambiguous; ask or preserve the established equivalent.
- Do not claim an item completed from documentation alone; verify reality.
- Do not let generated context exceed the mistakes or navigation cost it prevents.

## Validation

Run the Node validator from the project root or pass an explicit root:

```bash
node "${SKILL_DIR}/scripts/validate-context.mjs" /path/to/project
```

Output is human-readable. Markdown list items must remain contiguous: blank lines inside one list fail validation, including between multiline or nested items, while fenced examples are ignored. Markdown table checks always require compact delimiter cells such as `| --- | ---: | :--- |`; non-compact delimiters fail validation, while rows longer than 120 characters only warn without imposing a maximum length.

Useful environment controls:

- `VALIDATE_CONTEXT_ROOT=/path` as an environment fallback.
- `NO_COLOR=1` for logs consumed by CI or agents.

Exit `0` means no errors; warnings may still require judgment. Exit `1` means validation errors or invalid invocation. Validator design and check semantics live in [`docs/validation-design.md`](./docs/validation-design.md).

For a bounded first pass add `--limit=5` or use the `abcd-context/triage` Recipe with pi-actors. Use `--limit=0` for totals only. If findings are omitted, truncated or scanning is partial, inspect the relevant full diagnostics before certifying a repair. A limit changes reporting, never validation.

With pi-actors, prefer `abcd_context_validate` with the project root as `path` (default: current directory). For an explicitly requested one-off Recipe run, use `actors_spawn recipe=abcd-context/validate-context values={"path":"/path/to/project"}`.

## Completion Check

Use this as a final scan, not another documentation pass:

- Confirm that open work contains only real remaining work; record meaningful delivery in the established history surface.
- Keep durable rules, current contracts, and human navigation in their authoritative homes, with relevant entrypoints reachable.
- Remove stale or duplicate claims rather than layering a new explanation over them.
- Validate changed context, inspect warnings, and report unresolved drift. If nothing passes the Farmville guard, make no context edit.
