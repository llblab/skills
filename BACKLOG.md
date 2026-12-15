# Skills Backlog

## Installable skill capabilities

- [ ] Cover named-import Recipes in packaging checks when shipping a composition. Validate resolution with pi-actors rather than duplicating its runtime; keep core CI independent.

## Speech provider parity and offline operation

- [ ] For an opt-in Mistral TTS adapter, require a [Russian-capable voice](https://docs.mistral.ai/llms/studio/audio/specs-and-limits/languages/llms.txt), request [WAV](https://docs.mistral.ai/llms/studio/audio/specs-and-limits/audio-formats/llms.txt) and validate the decoded `audio_data` format before promising 16-bit output. Do not assume raw PCM bit depth. Revisit [Groq synthesis](https://console.groq.com/docs/text-to-speech) if Russian coverage appears.
- [ ] Verify whisper-cli with a user-installed multilingual model and Russian fixture under network isolation. Compare optional neural synthesis (Piper) with the eSpeak NG baseline before adding another engine.

## Portable skill evaluation

- [ ] **Observe ordinary routing and cognitive cost.** Use the operator evaluation guidance in `skill-evolution` with the four portable Skills owned by `@llblab/pi-grow-loop`. Compare its five continuation cases across hosts, including a non-Pi harness. Record validated outcomes, actual reads, selection errors and measured tokens separately from static and forced-invocation checks. Use an authorized model, reasoning level and bounded budget.
