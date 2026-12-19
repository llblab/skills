---
name: motion-design
description: Choreograph films, animatics and interface transitions. Owns timing, attention, continuity and audiovisual coherence, not UI behavior, information architecture or renderer APIs.
---

# Motion Design

Make movement communicate: what changes, why it changes, and where the viewer should look next. Build a specific experience for the subject, not a template with replaceable words. The requested result may be a finished film, an animatic, a motion study or a usable interface transition; deliver that stage, not an unsolicited production package.

## Choose the surface

- **Operated interface**: follow the transition path below. The product owns behavior, information architecture, semantics, keyboard access, focus, layout, performance and the design system. Do not redesign a product to make it easier to animate.
- **Film, animatic, rendered study or audio-led work**: read [production, review and delivery](references/production.md) before planning or revising it. HTML used only to render frames is not an application. For a deliberately seamless, object-led keynote treatment only, also read [the launch recipe](references/keynote-launch.md).
- **Both**: apply the relevant rules to each surface. Reuse the brief, visual tokens, assets and accepted timing. Keep one native source of truth; no parallel timeline or duplicate approvals.

Honor the chosen stack and its documented setup, APIs, animation primitives, media ownership, preview, export, diagnostic and test constraints. Use the existing implementation or simplest suitable stack otherwise. Do not hand-roll a supported capability, copy an unrelated stack's pipeline or silently switch engines. If the brief conflicts with the stack, explain the conflict and closest supported result, then continue only with an unaffected useful subset.

## Frame the change

Inspect the affected source, instructions, brand, assets, references, screenshots and audio before asking for anything. Identify the outcome, audience, platform, viewing size, constraints, stage and evidence that matter. Ask only for missing decisions that affect the outcome or block safe execution. Use reversible defaults elsewhere and note material assumptions.

Settle the one idea before polishing. Write the governing question in the viewer's words and choose the smallest accurate visual model that answers it.

- Separate must-know information from a cut list. Do not animate the cut list.
- Find a subject-specific hook: a recognizable problem, useful contrast, revealing action, question or unexpected result. Do not invent a misconception just to manufacture a twist.
- Prefer real product behavior, real examples and sourced data. A metaphor is useful only if it improves understanding without distorting the subject.
- Use names only where the viewer needs them; use one name consistently for each thing.
- Match the emotional register and visual language to the subject. Preserve an established product identity instead of replacing it with a fashionable film aesthetic.

When the direction is open and expensive to reverse, compare a few genuinely different compositions or motion ideas with the cheapest useful evidence: sketches, representative frames or a short motion study. Choose one and explain why. Do not generate alternatives for a settled direction.

For substantial new work, prove the hardest visual or timing assumption before the full build. Show that evidence at a requested approval gate. Do not add an approval stop when the direction is already accepted or execution is authorized.

## Choreograph attention

- **Meaning before activity**: Use movement to reveal order, grouping, causality, scale, state or material. If an effect does not improve communication or a deliberate emotional beat, remove it.
- **One primary focus**: Give the eye a clear path. Secondary motion supports the focal action rather than competing with it. Avoid whole-frame beat spam and motion added merely to prevent stillness.
- **Continuity with purpose**: Carry an object, position, color, direction or idea across a transition when that helps orientation. Morphs, cuts, dissolves and still holds are tools; choose from the brief and references, not a universal ban list.
- **Readable timing**: Budget time for recognition, reading and inference at the real viewing size. Keep the camera and critical text stable while they are read. A complex diagram may need a longer hold; do not shorten it to satisfy an arbitrary beat grid.
- **Intentional motion character**: Coordinate easing, mass, speed, overshoot and stagger. Use a restrained family of motion behaviors with meaningful variation, not the same entrance for every element. Use the engine's native animation facilities.
- **Coherent geometry**: Check intermediate shapes, masks, clipping, contact points, transform origins, bounds and occlusion. Correct endpoints do not prove a correct transition.
- **Interface continuity**: Keep input responsive, feedback timely and focus/state intact. Motion must not delay an action or be the only way to understand its result. Do not force film pacing or camera tricks onto an operated interface.

Tempo, duration, aspect ratio, frame rate, dimensions, typeface, material and 2D/3D treatment come from the brief and implementation context. Numeric guidance is a starting point unless the task makes it an acceptance requirement.

## Operated transitions

Anchor timing to the user action and system response, not a soundtrack. One note may suffice: starting state → visible change → settled state. Keep the native layout, lifecycle, controls and input handling. Avoid per-frame JavaScript for ordinary controls.

- Preserve keyboard access, focus and context during rapid repeat, cancellation, reversal, asynchronous completion and navigation. Check the actual states the product supports.
- Respect reduced motion without hiding the outcome. Keep essential text and feedback legible at real sizes, with sufficient contrast and non-color cues. Avoid flashing, disorientation and unnecessary full-field motion; assess applicable flash thresholds, not just flash count.
- Keep the interface operable with sound off. Respect autoplay, user playback settings and rights. Never require audio to confirm a state change.
- Inspect the transition at normal speed and intermediate states, including lead-in and follow-through. Exercise the primary flow, edge states, viewport and content extremes, keyboard and reduced motion. Run required project checks; visual inspection neither implies a new snapshot suite nor replaces application tests.

## Truth and handoff

Use short, plain, specific copy and visual explanation before paragraphs. Limit simultaneous reading load; do not impose a universal word count. On-screen anchors need not repeat narration verbatim, but captions must faithfully represent speech.

Never invent metrics, testimonials, product capabilities or factual-looking proof. Trace material claims, asset provenance and usage rights in the project's existing notes or a compact source record. Mark illustrative UI/data as illustrative; do not mistake a staged cursor animation for implemented functionality.

Record what was actually run or inspected and what remains unverified. Do not claim to have watched, listened, measured or passed an independent review without evidence. Use independent review when it materially helps and is available; do not make a subagent a universal dependency. Retain focused before/after evidence for significant fixes when useful, not a mandatory frame pair for every edit.

For an interface, deliver the working transition with a way to inspect it, not a film package. Report the chosen direction, delivered paths or surface, how to preview or reproduce it, checks actually run and remaining limits. Stop when the requested stage is evidenced; do not expand into extra formats, full renders or redesigns without a task reason.
