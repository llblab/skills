# AGENTS.md (text-to-speech)

[SKILL.md](./SKILL.md) owns the client architecture, provider contract, invocation, output format, and playback behavior.

### Operating Principles

- Keep `scripts/say.sh` a delegation-only Bash wrapper around `scripts/say.mjs`.
- Keep stdout strictly clean: raw WAV bytes for `--output -`, spoken text in playback mode, voice catalog for `--list-voices`; diagnostics belong on stderr.
- Never print `GEMINI_API_KEY` or auth headers; redact the active key from error messages.
- Only Gemini is implemented. Keep the provider seam intact when adding providers, and never reintroduce a silent cross-provider retry without explicitly documenting it.

### Discovered Constraints

- Request shape: `v1beta/models/<model>:generateContent` with `x-goog-api-key`, `responseModalities: ["AUDIO"]`, `speechConfig.voiceConfig` (prebuilt voices use `prebuiltVoiceConfig.voiceName`, custom ids use `voice`), and optional `speech_metadata.style` on the transcript part.
- Unary responses return either a complete `audio/wav` file or headerless `audio/L16` PCM. When wrapping PCM in a RIFF header, `dataLength` must be the decoded byte length, never the base64 string length.
- Playback mode must support WAV only; MP3-only players (`mpg123`) are not sufficient.
