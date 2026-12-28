# AGENTS.md (speech-to-text)

[SKILL.md](./SKILL.md) owns the client architecture, provider selection, fallback behavior, invocation, defaults, output format, and speaker-label semantics.

### Operating Principles

- Keep `scripts/transcribe.sh` a delegation-only Bash wrapper around `scripts/transcribe.mjs`.
- Keep stdout limited to the requested transcript or JSON payload; fallback notices and diagnostics belong on stderr because attachment handlers insert stdout into user turns.
- Never print `OPENAI_API_KEY`, `GROQ_API_KEY`, `MISTRAL_API_KEY`, `GEMINI_API_KEY`, or auth headers in diagnostics; redact active keys from error and fallback messages.
- Validate arguments and file readability before attempting any provider call.
- A single explicit `--provider <name>` must never fall back to a different cloud provider; `auto` uses bundled TinyASR when no automatic cloud keys or overrides are present; otherwise it shuffles only automatic providers with present API keys and falls back through them, while explicit comma-separated chains follow their given order.

### Discovered Constraints

- OpenAI: `gpt-transcribe` sends `languages[]` and `response_format=json`; `gpt-4o-transcribe-diarize` requires `response_format=diarized_json`, `chunking_strategy=auto`, at most one `language`, and rejects `prompt`; max 25 MB.
- Groq: use `response_format=text` for plain text and `verbose_json` for `--diarize` or `--json`; diarization uses `diarize=true`, `timestamp_granularities[]=segment`, and `segment.speaker`.
- Mistral: use `response_format=json`; diarization uses `diarize=true`, `timestamp_granularities=segment`, and `segment.speaker_id`; rejects `prompt`.
- Gemini: use `v1beta/models/<model>:generateContent` with `x-goog-api-key`, inline base64 audio, and `generationConfig.audioTranscriptionConfig` (`languageCodes`, `diarization`, `wordTimestamp`); join multi-part `audioTranscription.text` with spaces for plain output and read `speakerLabel` + `words[0].startOffset` for diarization; rejects `prompt`.
