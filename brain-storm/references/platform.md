# Reusable systems and extensions

Use only the lens relevant to the open decision. Keep the result independent of a particular host or optional collaborator.

## Portability Lens

When designing for systems intended to be reused, forked, extended, or installed in multiple contexts, classify each idea:

- Mandatory kernel: required for the base system to function
- Optional module: useful but disableable/omittable
- Reference implementation: example/default, not a universal mandate
- Tooling/operations: helps build, launch, observe, or maintain
- Product-specific layer: belongs to a particular downstream instance

Prefer designs where optional capability is modular, documented, and easy to disable. A module is not harmful merely because some instances do not need it; it becomes harmful when it is presented as unavoidable core, leaks policy into neutral layers, or creates hidden dependencies.

Useful portability questions:

- Can another instance reuse this without adopting this product's identity or politics?
- Is this mechanism, policy, content, or narrative?
- Can it be parameterized instead of hardcoded?
- Can it be disabled without breaking the base path?
- Does it create hidden infrastructure, indexer, service, or operator assumptions?
- Which document or interface becomes the source of truth?

## Extension/Platform Lens

When designing extensible systems, keep the layers distinct:

- Loader/discovery: how extensions/modules are found
- Identity: how ownership and conflicts are named
- Registry: how capabilities are registered/unregistered
- Routing: how events/actions/callbacks reach owners
- Runtime ports: what safe capabilities owners receive
- Diagnostics: how users/operators see registered state and failures
- Fallbacks: what happens when an owner is missing or stale

Prefer stable identity keys, narrow typed ports, explicit ownership, and graceful stale-state behavior. Avoid passing raw internals when a smaller port captures the real need.

Useful extension questions:

- Who owns this action/callback/event?
- What is the smallest safe capability surface?
- Is this a low-level hook or a structured UI/API surface?
- What happens when the owner disappears?
- How are conflicts diagnosed?
