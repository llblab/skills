# @llblab/skills

Independent skills for coding agents. Use them individually or combine them around a task.

## Understand a problem

[**Brain Storm**](brain-storm/SKILL.md) helps you explore alternatives, investigate an open question or choose an approach. Start with whichever decision you need to make.

[**Extra Self**](extra-self/SKILL.md) examines the incentives and feedback loops that keep a problem alive long after its apparent cause has been fixed.

[**Semantic Atlas**](semantic-atlas/SKILL.md) explains how a system works, from a single request traced in conversation to an interactive map you can explore offline.

## Work on a codebase

[**Ego Peer**](ego-peer/SKILL.md) checks who owns the work in a shared checkout and helps you contribute without disturbing someone else’s changes.

[**Domain DAG**](domain-dag/SKILL.md) traces dependencies to show where behavior belongs, which interfaces should be public and how to break import cycles.

[**Coding Contract**](coding-contract/SKILL.md) takes an authorized change from investigation to tested code, keeping the scope clear and reporting what remains unverified.

## Design an experience

[**Frontend Design**](frontend-design/SKILL.md) shapes what people notice first, what they can do next and how they recover from mistakes across screen sizes and input methods.

[**Motion Design**](motion-design/SKILL.md) guides attention through timing and continuity, from a panel closing in an interface to a scene unfolding in a film.

[**Shader Optimization**](shader-optimization/SKILL.md) reduces GPU work while preserving the look of an effect. It checks visual differences separately from measured speed gains.

## Work with speech

[**Speech to Text**](speech-to-text/SKILL.md) transcribes recordings and voice notes. Bundled TinyASR and TinyLID recognize English, Russian and Ukrainian offline. Use `--provider tinyasr` to keep audio local even when cloud keys are configured.

[**Text to Speech**](text-to-speech/SKILL.md) turns a script into narration for playback or export to WAV, with local eSpeak NG or a choice of cloud voices.

## Maintain a project

[**ABCd Context**](abcd-context/SKILL.md) finds contradictions between project instructions, open work, release history and documentation. An audit leaves files untouched.

[**Re-Review**](re-review/SKILL.md) checks whether a change solves the original problem, especially when the parts pass separately but fail together. It reports findings without editing the work.

[**Release Flow**](release-flow/SKILL.md) traces an authorized GitHub release from the action that triggers publication to verification of the published revision on GitHub and npm.

[**Skill Evolution**](skill-evolution/SKILL.md) replays real tasks to find out why a skill fell short. Did the agent miss the skill, misapply it, or need a capability it lacked?

## Installation

Copy a complete skill directory into your agent’s skills folder. Each linked `SKILL.md` describes its requirements and usage.

To install the collection in Pi:

```sh
pi install npm:@llblab/skills
```

Contributors can check the [project guidelines](https://github.com/llblab/skills/blob/main/AGENTS.md), browse [open work](https://github.com/llblab/skills/blob/main/BACKLOG.md) or run the [context validator](abcd-context/README.md).
