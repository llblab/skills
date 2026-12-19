# Rendered media and audiovisual production

Use the applicable parts for a film, animatic, rendered study or sound-led sequence. Apply the [shared choreography and accessibility rules](../SKILL.md) as well.

## Implementation independence

Honor an explicitly requested stack. Otherwise reuse a suitable existing project or choose the simplest available stack that meets the brief. HTML/browser rendering, fframes/Rust and other suitable engines are implementation choices, not required stages of one pipeline.

Build one native source project. No HTML wrapper, browser approval page, second implementation or fixed file count is required. Planning artifacts may be Markdown with images, a contact sheet, HTML, PDF, a native preview or another inspectable format.

## Plan the sequence

Scale planning to the change. A revised transition may need one timing note; a new film needs a scene map and a rough timing pass.

For each scene or transition, capture:

- **Purpose**: The one addition to understanding, feeling or task clarity.
- **Timing**: Start, duration and important cues in the engine's native timing model; beats only when they are useful.
- **Composition**: Focal element, hierarchy, words and relevant states.
- **Action**: Starting state, key action, response, reading or recovery interval, and ending state.
- **Continuity**: What persists, changes or hands attention to the next idea.
- **Sound**: Voice, music or cue when needed; silence is a valid choice.
- **Evidence**: The source of a claim or a concrete observation that shows the scene works.

Make this map the basis of the native timeline, scene definitions or event/state transitions, not a second timing database. Derive related animation, footage, audio and caption cues from the same timings. Respect the engine's scene-local timing and overlap semantics rather than forcing everything into one global object.

For music- or voice-led work, choose or measure the real audio before locking timing. Align meaningful actions with phrases, transients and pauses; not every beat needs an event. For interactive motion, user action and system state set timing, not a soundtrack.

## Sound and captions

Use sound when it serves the brief. Music, voice, recorded effects, authorized generated audio or silence are choices, not required ingredients. Confirm usage rights and any necessary voice/likeness permission.

Give important actions a deliberate sonic relationship without sounding every decorative movement. Protect speech intelligibility, duck competing audio where appropriate and avoid distracting cue density. Set and measure loudness and true-peak targets for the delivery context through the engine's supported audio workflow; do not assume one target fits every medium. An interface must remain operable with sound off and respect playback controls and autoplay constraints.

- For films with speech, provide accurate synchronized captions in the format required by the channel, and a transcript when needed. Burn-in versus a separate track depends on delivery; captions are not required to duplicate every label in a silent motion study.
- For interactive experiences, respect reduced-motion preferences without hiding state changes or breaking flows. For rendered films, assess the need for a lower-motion alternative or static equivalent with the audience and channel; do not automatically export an unrequested alternate cut.
- Check legibility at the actual delivery size and keep captions and critical content clear of platform overlays and safe-area obstructions.

## Build and review

For rendered media, make visual sampling reproducible from timeline time/frame, assets and configuration without relying on prior playback, wall-clock timers or accumulated simulation. Resolve media and fonts before compositing the relevant frame. Use native frame sampling and media synchronization rather than reproducing another stack's APIs. This requirement does not replace an application's event-driven state model.

Review with the chosen implementation's supported preview, frames, contact sheets, diagnostics and audio tools. Follow its required checks and test policy; visual artifact inspection does not imply creating a snapshot suite or test harness, nor does it waive required application checks.

Keep iteration proportional: inspect the changed range plus enough lead-in and follow-through to judge its transition; broaden when sequence, timing, audio or layout dependencies change. Prefer native preview to repeated full encodes. A preview request is not a request for final export; an explicit final-export request does not need another confirmation. Follow the engine's preview-launch and review handoff procedure.

### Evidence to Collect

Choose the evidence that covers the task and the applicable implementation requirements:

- **Composition and comprehension**: Inspect representative frames or rendered UI at the actual viewing size. Use a contact sheet for sequence-level hierarchy, continuity and pacing.
- **Motion integrity**: Inspect entrances, exits, boundaries and intermediate geometry for pops, clipping and accidental discontinuities. Use native diagnostics where available; inspect warnings rather than treating every deliberate cut or blink as a defect.
- **Timing and synchronization**: Check reading intervals and align picture, voice, captions and cues. For seekable rendered media, spot-check stable frame sampling when relevant to the change, without inventing a regression harness.
- **Sound**: Measure levels when audio is present. Review muted playback and audio-only playback when those facilities are available; measurements alone do not prove a listening review.
- **Final media**: After a requested export, check the actual file's dimensions, frame rate, duration, streams and required encoding properties, not just the project settings.

## Delivery

For a finished-film request, the deliverable is the encoded film, not just a storyboard, source file or still. Include the native source project, required assets or retrieval instructions, dependency information and reproducible export commands. Existing projects keep their established organization; no separate source bundle is needed merely for a revision.

For preview, animatic or interface work, deliver the corresponding preview, motion study or working implementation with a concrete way to inspect it. Do not force a video export or film documentation package onto a component change.

Ship the requested or agreed aspects, resolutions and alternative versions, plus accessibility outputs required for the delivery context. Recompose when another aspect needs a different hierarchy or camera path; a blind crop is not a substitute for checking the composition. Keep source, licensing, decisions and verification records in the smallest useful existing artifact set. No mandatory `directions.html`, JSON token file, SRT for silent work or fixed output filenames.

## Optional Creative Recipes

Recipes are starting points, not the default identity of every film. Use one only when requested or supported by the brief and references. They do not override product/interface requirements, renderer constraints, accessibility or the requested scope.

- **Continuous product launch**: For a deliberately seamless, object-led keynote treatment, read [the launch recipe](keynote-launch.md). Do not select it merely because the subject is a product.
- **Explanatory model**: Question or recognizable situation → smallest accurate model → real example → changed variable or contrast → payoff and next step. Let evidence and audience needs set the proportions. A twist, music drop, cursor or looping ending is optional.
- **Other directions**: Derive the form from the subject and references. A kinetic-typography piece, documentary edit, restrained technical explanation or functional UI transition need not imitate either recipe.
