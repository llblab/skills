# AGENTS.md (text-to-speech)

[SKILL.md](./SKILL.md) owns the client architecture, provider selection, fallback behavior, invocation, output formats, and playback behavior.

### Operating Principles

- Keep `scripts/say.sh` a delegation-only Bash wrapper around `scripts/say.mjs`, and keep the Edge direct TLS/WebSocket engine isolated in `scripts/edge.mjs`.
- Keep stdout strictly clean: raw audio bytes for `--output -`, spoken text in playback mode, voice lists for `--list-voices`; send fallback notices and diagnostics to stderr.
- Never print `OPENAI_API_KEY`, `GEMINI_API_KEY`, or auth headers in diagnostics; redact active keys from error and fallback messages.
- A single explicit `--provider <name>` must never fall back to another provider; `auto` shuffles available key-based providers and appends free `edge` as fallback.

### Discovered Constraints

- OpenAI: uses Realtime WebSocket (`gpt-realtime-2.1-mini`, 24 kHz mono PCM16 wrapped in WAV); requires Node.js 24+ built-in `WebSocket` with custom headers.
- Gemini: uses `v1beta/models/<model>:generateContent` with `x-goog-api-key`, `responseModalities: ["AUDIO"]`, `speechConfig.voiceConfig`, and optional `speech_metadata.style`. Unary requests return WAV or raw `audio/L16` PCM; when wrapping PCM in a RIFF header, always compute `dataLength` from the decoded byte buffer length, never the base64 string length.
- Edge: direct binary WebSocket payload begins immediately after declared header bytes; MP3 output starts with valid frame sync; supports SRT subtitles and JSONL metadata.
