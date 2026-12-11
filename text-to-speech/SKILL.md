---
name: text-to-speech
description: Synthesize speech or voiceover from text through OpenAI, Gemini, or free Microsoft Edge TTS, with automatic fallback from configured key-based providers to free Edge; save WAV/MP3 audio, subtitles, or metadata, or play locally. Not audio transcription.
---

# Text to Speech

Standalone zero-dependency Node.js text-to-speech client supporting both key-based providers (OpenAI, Gemini) and free Microsoft Edge TTS. Run `scripts/say.sh` relative to this skill directory (canonical entrypoint: `scripts/say.mjs`; Edge engine: `scripts/edge.mjs`). Requires Node.js 18+ (Node.js 24+ for OpenAI Realtime WebSocket), Bash, and internet access. Do not put API keys in commands or logs, and tell listeners when sharing AI-generated speech.

## Usage

```bash
./scripts/say.sh "Привет! Это проверка озвучки." --lang ru --output hello.wav
./scripts/say.sh "Привет!" --lang ru                              # Synthesize and play locally
./scripts/say.sh --provider gemini "Hello!" --voice Fola --instructions "Warm and friendly" --output hello.wav
./scripts/say.sh --provider openai --file narration.txt --voice marin --output narration.wav
./scripts/say.sh --provider edge --file input.txt --lang ru --rate +30% --write-media out.mp3 --write-subtitles out.srt
printf '%s\n' 'Hello.' | ./scripts/say.sh --file - --output - > out.audio
./scripts/say.sh --list-voices [--provider auto|openai|gemini|edge]
```

## Providers

| Provider | Tier | Env var | Default model & voice | Output | Notes |
| --- | --- | --- | --- | --- | --- |
| `openai` | Paid | `OPENAI_API_KEY` | `gpt-realtime-2.1-mini`, `marin` | 24 kHz mono WAV | Node.js 24+ WebSocket; `--instructions`; 4,000-character limit |
| `gemini` | Paid | `GEMINI_API_KEY` | `gemini-3.8-flash-tts`, `Fola` | 24 kHz mono WAV | Direct REST `v1beta`; `--instructions` (`speech_metadata.style`); prebuilt & custom `voice_*` IDs |
| `edge` | Free | *(none)* | Edge neural, by `--lang` | MP3 | Always available keyless; `--rate`, `--volume`, `--pitch`, `--write-subtitles` (SRT), `--write-metadata` (JSONL) |

## Provider Selection & Fallback

- **Single explicit `--provider <name>`** (e.g. `--provider edge` or `--provider gemini`): pinned to that provider only; fails fast without falling back.
- **Explicit chain `--provider p1,p2,...`** (e.g. `--provider gemini,openai,edge`): tries providers in the given order with fallback, logging redacted notices on stderr.
- **`--provider auto`** (default when omitted):
  1. Uses `TTS_PROVIDER` if set (single provider or comma-separated chain).
  2. Pins `edge` when Edge-only flags (`--write-subtitles`, `--write-metadata`, `--volume`, `--pitch`, `--boundary`) are passed.
  3. Pins the matching provider when `--model` or `--voice` unambiguously identifies one.
  4. Otherwise discovers which paid API keys are present (`OPENAI_API_KEY`, `GEMINI_API_KEY`), shuffles those available paid providers in random order, and appends free `edge` at the end as automatic fallback. When no keys are set, free `edge` runs directly.

## CLI Options

- `--text`, `-t` / `--file`, `-f` — text source (or one positional argument; `-` reads stdin).
- `--provider`, `-p` — `auto`, `openai`, `gemini`, `edge`, or a comma-separated fallback list; default: `auto`.
- `--output`, `-o`, `--write-media` — output audio path (`-` writes raw WAV/MP3 bytes to stdout). Omit for local detached playback.
- `--voice`, `-v` — provider voice name or ID (`default` uses provider default).
- `--lang`, `--language` — language shortcut for Edge default voice (`en`, `ru`, `de`, `fr`, `es`, `it`, `zh`, `ja`).
- `--model`, `-m` — override provider model (`default` uses provider default).
- `--instructions`, `--style` — delivery style guidance (OpenAI and Gemini).
- `--rate`, `--volume`, `--pitch`, `--boundary` — Edge prosody and boundary controls.
- `--write-subtitles`, `--write-metadata` — Edge SRT subtitle and JSONL boundary outputs.
- `--list-voices`, `-l` — show voices for the selected provider.
- `--help`, `-h` — usage.

## Playback & Output

- Without `--output` / `--write-media`, audio is saved to a temp file matching its real container (`.wav` or `.mp3`), played detached via an auto-detected local player (`ffplay`, `mpv`, `vlc`/`cvlc`, `afplay`, `mpg123` for MP3, `paplay`/`aplay` for WAV, or Windows default app), and the spoken text is printed to stdout.
- Diagnostics and fallback notices go to stderr (API keys redacted); nonzero exit status on failure.
