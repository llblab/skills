# @llblab/skills

Each skill works independently of Pi. For skills with executable Recipes, **pi-actors is the reference runtime for installing those capabilities as tools**. The optional Pi extension discovers skills; it does not install pi-actors or run Recipes.

Choose one discovery route for the collection:

- **Standalone skills:** use the project or global skill directories of your host. Pi also supports the root package through its static `pi.skills` manifest, including package selection filters.
- **Optional Pi extension:** keep this whole checkout outside automatically scanned skill roots. Run `pi -e /absolute/path/to/skills/pi-extension.js` or add the same absolute file path to `extensions` in Pi settings. Do not install the root package as well.

The adapter offers only collection names not already visible as skills at resource discovery. It does not replace winners or clean up pre-existing collisions. Pi batches concurrent discovery handlers, so simultaneous providers can still collide. The adapter respects CLI `--no-skills`; it cannot infer a host's private SDK settings or static package filters. Use static installation for selective imports and host policy for strict resource exclusion.

## Choose the outcome

- [Brain Storm](brain-storm/SKILL.md) can explore options, **conduct research** or converge on a design. Ask for one directly: “Compare these sources, explain the disagreement and tell me what would settle it.” Asking for an inquiry brief stops at the plan. In longer work, carry the chosen outcome separately from the route and name what would reopen the decision.
- [Coding Contract](coding-contract/SKILL.md) governs authorized implementation. For a separate [Re-Review](re-review/SKILL.md), hand off the exact result, evidence and limits. A review checks the integrated outcome, not just the last change, and returns a verdict, not edits.
- [Shader Optimization](shader-optimization/SKILL.md) simplifies GPU shader code and checks visual trade-offs. Try “Reduce the cost of this animated fragment shader while keeping its soft edges and color response.”
- [ABCd Context](abcd-context/SKILL.md) audits without changing files or installing tools. Request reconciliation to apply corrections.
- [Release Flow](release-flow/SKILL.md) is for an explicitly authorized release, not a readiness check. It distinguishes who creates the tag from who publishes the result.

These are independent choices, not a required pipeline. Follow each skill's local links for the selected operation, such as a rendered film rather than an interface transition.

## Install a capability with pi-actors

Once your host has discovered the skill and pi-actors is available, ask the agent to run a Recipe once or install it as a persistent tool. For example, choose one:

```text
actors_spawn recipe=abcd-context/triage values={"path":"."}
actors_tool_register name=abcd_context_triage from=abcd-context/triage
```

The first checks the current project. The second registers a shortcut without running the check. Reuse existing tools and verify `callable_now` before invoking a new one. For reusable combinations, use named Recipe imports. See each skill’s SKILL.md for supported operations, prerequisites and effects.

## Run the validators without an agent

Install as a development dependency with `npm install -D @llblab/skills`. From the consuming repository:

```sh
npm exec -- abcd-context . --limit=5
npm exec -- domain-dag --root .
```

Both commands run locally. The first checks project documentation; the second checks source imports. Verify the reported file and edge counts before trusting a clean graph. For nonstandard layouts pass `--config path/to/config.json` to domain-dag. Neither command requires Pi or registers tools.

**Breaking change from 2.x:** replace explicit paths to `index.js` or `p-extension.js` with `pi-extension.js`. Import the optional adapter from `@llblab/skills/pi-extension` instead of `@llblab/skills`. The package root no longer exports a harness. Static skill discovery needs no migration.

## Maintaining this collection

See [project rules](AGENTS.md), [open work](BACKLOG.md) and the [context validator](abcd-context/README.md).

## Evolving variants

Use [skill-evolution](skill-evolution/SKILL.md) (formerly `agent-bootstrap`) to compare, promote or reconcile authorized copies. Update explicit name filters and invocations on upgrade. Discovery never edits files. Keep host-specific adaptations even when a shared behavior converges.
