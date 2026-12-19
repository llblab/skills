# Developing the skills collection

Optimize for useful decisions an agent can make, not the number or size of skills. Count the cost of finding, reading, using, verifying and maintaining them. Prefer changes that solve several real tasks without coupling their owners.

## Design

- Give each skill an independently useful promise and a short description that distinguishes it from its nearest alternative. Mark operators that organize other skills with boolean `meta: true` and state their role in the description.
- Expand coverage where real tasks expose missing expertise. Favor complementary specialists whose outputs unlock decisions for others. Test the joint result without making the combination mandatory.
- Keep skills portable across hosts. Package local references, scripts and fixtures with their owner. Keep host adapters outside skill directories and repository policy out of portable instructions.
- Treat instructions as paid context. Measure before cutting; preserve the scenarios behind each safeguard. Move conditional depth behind explicit reading triggers rather than dropping it.

## Standalone skills, installable capabilities

pi-actors is the reference runtime for installing executable capabilities as tools, not a dependency of the skills. Preserve standalone commands and their prerequisites. Never require a tool installation to read a skill.

- For each useful public operation with a stable command contract, ship a local Recipe in the owning skill’s `recipes/`. Do not wrap private helpers, tests or judgment-only instructions.
- In that skill’s SKILL.md, name the Recipe, explain when to use it and how to install it, and disclose material side effects. Keep argument defaults in the Recipe. Specialize via `from`; compose through named imports, not copied commands.
- Separate discovery, registration, activation and execution. Respect host policy and existing tools. Verify `callable_now`; installation does not authorize execution.
- Check packed resources without pi-actors. Test runtime resolution, invocation and composition separately with safe inputs. Report untested paths explicitly.

## Working here

Use [skill-evolution](skill-evolution/SKILL.md) for collection changes. Start with a real failure, missed opportunity or successful combination worth repeating. Optional methods such as grow, drying and while-true may help; no external skill or runtime is required to maintain this repository.

Keep collection tooling under `.github/` where practical. For membership changes, check `package.json` files, static discovery, the optional `pi-extension.js` adapter and explicit name migrations. Run `npm run validate`; inspect the packed artifact for changed resources. Separate packaging evidence from observed agent behavior; use the relevant [decision checks](.github/tests/decision-cases.md) when changing routing or handoffs. A push to `main` with a version increase triggers publication; require explicit release authorization.

[README.md](README.md) owns installation and usage. Canonical open work: BACKLOG.md
