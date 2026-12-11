---
name: text-to-speech
description: Synthesize speech or voiceover from supplied text with Gemini 3.8 Flash TTS, optionally styled and with prebuilt or custom voices; save 24 kHz mono WAV or play locally. Not audio transcription.
---

# Text to Speech

Standalone zero-dependency Node.js text-to-speech client. Run `scripts/say.sh` relative to this skill directory (canonical entrypoint: `scripts/say.mjs`). Requires Node.js 18+, Bash, internet access, and an exported `GEMINI_API_KEY`. Do not put the key in commands or logs, and tell listeners when sharing AI-generated speech.

Gemini is currently the only provider. Additional providers are expected later, so `--provider gemini` stays accepted; `auto` resolves to it.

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

- `text` is read as a verbatim transcript. Delivery style belongs in `--instructions`, which is sent as `speech_metadata.style`; the model is generative, so listen back when exact wording matters.
- `--voice` accepts a prebuilt studio voice (e.g. `Fola`, `Kore`, `Puck`), an Extended Voice Library id, or a `voice_*` / `voicekey_*` custom or replicated voice. `--list-voices` shows the live catalog when `GEMINI_API_KEY` is set, and the featured subset otherwise.
- `--model` overrides the model; other Gemini TTS models share the same request shape.

## CLI Options

- Text source: one positional argument, `--text`/`-t`, or `--file`/`-f` (`-` reads stdin).
- `--output`, `-o`, `--write-media` — output WAV path; `-` writes raw WAV bytes to stdout. Omit to play locally.
- `--voice`, `-v` — voice name or id (`default` uses the provider default).
- `--model`, `-m` — override the model (`default` uses the provider default).
- `--instructions`, `--style` — delivery style guidance.
- `--provider`, `-p` — accepted for forward compatibility; only `gemini` (or `auto`) resolves.
- `--list-voices`, `-l` — list available voices.
- `--help`, `-h` — usage.

## Playback & Output

- Audio is always a real 24 kHz mono 16-bit WAV, whether the provider returns a complete WAV or headerless `audio/L16` PCM; multiple audio parts are concatenated into one valid container.
- Without `--output`, the WAV is written to a temp file, played detached by an auto-detected local player (`ffplay`, `mpv`, `vlc`/`cvlc`, `afplay`, `paplay`, `aplay`, or the Windows default app), and the spoken text is printed to stdout.
- Diagnostics go to stderr with the API key redacted; failures exit nonzero without writing a partial file.
