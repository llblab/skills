---
name: text-to-speech
description: Synthesize speech or voiceover from text with local eSpeak NG or cloud voices. Supports style instructions, custom voices, 24 kHz mono WAV and local playback. Not transcription.
---

# Text to Speech

Optional pi-actors integration: run `actors_spawn recipe=text-to-speech/say` with the appropriate `values`, or install with `actors_tool_register name=text_to_speech_say from=text-to-speech/say`. Reuse existing tools; check `callable_now` before invocation. Use `text` for authorized synthesis. The Recipe plays audio locally. Cloud synthesis sends text to the selected provider and may incur charges. For file output use the standalone CLI.

Standalone zero-dependency Node.js text-to-speech client. Run `scripts/say.sh` relative to this skill directory (canonical entrypoint: `scripts/say.mjs`). Requires Node.js 18+, Bash and, for cloud use, internet access, and the selected provider’s exported API key. Do not put the key in commands or logs, and tell listeners when sharing AI-generated speech.

**Diagnostics:** Run `scripts/say.sh --doctor` or `text-to-speech/doctor` with pi-actors. Reports key presence and local prerequisites, not account validity or quota. No requests, playback or downloads. Install with `actors_tool_register name=text_to_speech_doctor from=text-to-speech/doctor`.

**Offline:** Use `--provider local` with installed `espeak-ng` and `ffmpeg`. The default voice is `ru`; inspect `--list-voices` for alternatives. No model or style options. This is lightweight, non-neural speech. Pass `provider=local` in the Recipe. No key, download or cloud fallback.

`auto` stays on Gemini. Choose `--provider openai` (Recipe: `provider=openai`) explicitly; no cross-provider fallback.

## Usage

```bash
./scripts/say.sh "Привет! Это проверка озвучки." --output hello.wav
./scripts/say.sh "Привет!"                                        # Synthesize and play locally
./scripts/say.sh --file narration.txt --voice Kore --instructions "Warm and enthusiastic" --output narration.wav
printf '%s\n' 'Hello.' | ./scripts/say.sh --file - --output - > hello.wav
./scripts/say.sh --list-voices
```

## Provider

| Provider | Env var | Default model & voice | Output |
| --- | --- | --- | --- |
| `gemini` | `GEMINI_API_KEY` | `gemini-3.8-flash-tts`, `Fola` | 24 kHz mono 16-bit WAV |
| `xai` | `XAI_API_KEY` | Automatic language, `eve` | 24 kHz mono WAV |
| `elevenlabs` | `ELEVENLABS_API_KEY` | `eleven_multilingual_v2`, voice ID required | 24 kHz mono WAV |
| `openai` | `OPENAI_API_KEY` | `gpt-4o-mini-tts`, `alloy` | 24 kHz mono 16-bit WAV |

Use `--provider xai` for Grok synthesis. `--list-voices` shows the default only; model and style overrides are unsupported.

For ElevenLabs, pass `--provider elevenlabs --voice VOICE_ID` from your account. Requires access to `pcm_24000`; no style instructions or voice listing in this adapter.

OpenAI uses the speech REST endpoint with raw PCM and optional `instructions`. `--list-voices` gives an offline subset. The following options describe Gemini:

- `text` is read as a verbatim transcript. Delivery style belongs in `--instructions`, which is sent as `speech_metadata.style`; the model is generative, so listen back when exact wording matters.
- `--voice` accepts a prebuilt studio voice (e.g. `Fola`, `Kore`, `Puck`), an Extended Voice Library id, or a `voice_*` / `voicekey_*` custom or replicated voice. `--list-voices` shows the live catalog when `GEMINI_API_KEY` is set, and the featured subset otherwise.
- `--model` overrides the model; other Gemini TTS models share the same request shape.

## CLI Options

- Text source: one positional argument, `--text`/`-t`, or `--file`/`-f` (`-` reads stdin).
- `--output`, `-o`, `--write-media` — output WAV path; `-` writes raw WAV bytes to stdout. Omit to play locally.
- `--voice`, `-v` — voice name or id (`default` uses the provider default).
- `--model`, `-m` — override the model (`default` uses the provider default).
- `--instructions`, `--style` — delivery style guidance.
- `--provider`, `-p` — `local`, `gemini`, `auto`, `elevenlabs`, `xai` or `openai`.
- `--list-voices`, `-l` — list available voices.
- `--help`, `-h` — usage.

## Playback & Output

- Output is 24 kHz mono 16-bit WAV. Gemini parts may be PCM WAV or raw `audio/L16` (assumed for headerless audio without MIME metadata). The client combines validated samples and rejects incomplete generations, incompatible formats or incomplete samples rather than resampling.
- Without `--output`, the WAV is written to a temp file, played detached by an auto-detected local player (`ffplay`, `mpv`, `vlc`/`cvlc`, `afplay`, `paplay`, `aplay`, or the Windows default app), and the spoken text is printed to stdout.
- Diagnostics go to stderr with the API key redacted; failures exit nonzero without writing a partial file.
