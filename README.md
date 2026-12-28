# @llblab/skills

Each skill works independently of Pi. For skills with executable Recipes, **pi-actors is the reference runtime for installing those capabilities as tools**.

Choose one source for each skill:

- **Standalone:** place skill directories in your host's project or global skill directory. Pi scans `~/.agents/skills/` automatically.
- **Pi package:** run `pi install npm:@llblab/skills`. Pi discovers the skills through the package's static `pi.skills` manifest. Use package filters to exclude names already supplied elsewhere.

**Upgrading to 4.x:** static discovery is unchanged. The optional adapter no longer fills unoccupied names. Remove `pi-extension.js` from `-e` arguments or extension settings and replace imports of `@llblab/skills/pi-extension` with native skill discovery. Do not install the package a second time if Pi already scans this checkout.

## Choose the outcome

- [Brain Storm](brain-storm/SKILL.md) can explore options, **conduct research** or converge on a design. Ask for one directly: “Compare these sources, explain the disagreement and tell me what would settle it.” Asking for an inquiry brief stops at the plan. In longer work, carry the chosen outcome separately from the route and name what would reopen the decision.
- [Coding Contract](coding-contract/SKILL.md) governs authorized implementation. For a separate [Re-Review](re-review/SKILL.md), hand off the exact result, evidence and limits. A review checks the integrated outcome, not just the last change, and returns a verdict, not edits.
- [Speech to Text](speech-to-text/SKILL.md) uses bundled TinyASR when no automatic cloud keys or overrides are configured. Pin `--provider tinyasr` to stay offline. TinyLID selects English, Russian or Ukrainian offline unless a language is specified. Node.js alone handles 16 kHz mono PCM16 WAV; other formats need FFmpeg. See [component licenses](speech-to-text/tinyasr/NOTICE.md).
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

## Maintaining this collection

See [project rules](https://github.com/llblab/skills/blob/main/AGENTS.md), [open work](https://github.com/llblab/skills/blob/main/BACKLOG.md) and the [context validator](abcd-context/README.md).

## Evolving variants

Use [skill-evolution](skill-evolution/SKILL.md) (formerly `agent-bootstrap`) to compare, promote or reconcile authorized copies. Update explicit name filters and invocations on upgrade. Discovery never edits files. Keep host-specific adaptations even when a shared behavior converges.
