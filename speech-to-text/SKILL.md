---
name: speech-to-text
description: Transcribe recorded audio or voice messages into text locally with whisper.cpp or through OpenAI, Groq, Mistral, Gemini, xAI or ElevenLabs, with automatic provider fallback, optional language hints, recognition context, JSON output, and timestamped speaker labels. Not speech synthesis or translation.
---

# Speech to Text

Optional pi-actors integration: run `actors_spawn recipe=speech-to-text/transcribe` with the appropriate `values`, or install with `actors_tool_register name=speech_to_text_transcribe from=speech-to-text/transcribe`. Reuse existing tools; check `callable_now` before invocation. Use `file` for authorized audio only. Cloud provider calls send audio off-device, may incur charges and may fall back to another provider.

Standalone Node.js speech-to-text client for OpenAI, Groq, Mistral, Gemini, xAI and ElevenLabs. Run `scripts/transcribe.sh` relative to this skill directory (canonical client: `scripts/transcribe.mjs`). Requires Node.js 18+, Bash and, for cloud use, internet access, and at least one exported provider key (`OPENAI_API_KEY`, `GROQ_API_KEY`, `MISTRAL_API_KEY`, `GEMINI_API_KEY` `XAI_API_KEY` or `ELEVENLABS_API_KEY`). Do not put API keys in commands or logs, and do not upload audio the user did not authorize sending to the selected provider(s).

**Diagnostics:** Run `scripts/transcribe.sh --doctor` or `speech-to-text/doctor` with pi-actors. Reports key presence and local prerequisites, not account validity or quota. No requests, playback or downloads. Install with `actors_tool_register name=speech_to_text_doctor from=speech-to-text/doctor`.

**Offline:** Use `--provider local` with user-installed `whisper-cli`, a multilingual whisper.cpp model at `WHISPER_MODEL` (or `--model`) and local audio, preferably 16 kHz mono WAV. Accepts one language; no JSON, prompt or diarization. Local cannot be combined with a provider list. Pass `provider=local` in the Recipe. No key, download or cloud fallback.

## Usage

```bash
./scripts/transcribe.sh recording.ogg
./scripts/transcribe.sh --provider groq,mistral,openai --file recording.ogg --lang ru > transcript.txt
./scripts/transcribe.sh --provider openai interview.m4a --lang ru --lang en --prompt "Product names: Divlet, Pi."
./scripts/transcribe.sh --provider gemini meeting.ogg --diarize --lang ru-RU
./scripts/transcribe.sh --provider openai meeting.m4a --diarize --json > segments.json
```

## Providers

| Provider | Env var | Default model | Diarization | Notes |
| --- | --- | --- | --- | --- |
| `openai` | `OPENAI_API_KEY` | `gpt-transcribe` | `gpt-4o-transcribe-diarize` (retiring Feb 26, 2027) | Multi-`--lang` on `gpt-transcribe`; `--prompt` except with `--diarize`; 25 MB limit; FLAC, MP3, MP4, MPEG, MPGA, M4A, OGG, WAV, WEBM |
| `groq` | `GROQ_API_KEY` | `whisper-large-v3-turbo` | `--diarize` (`verbose_json`) | Single `--lang`; `--prompt` supported; preserves provider `speaker` labels |
| `xai` | `XAI_API_KEY` | `grok-voice-transcribe-2.0` | Plain or JSON | Explicit only; one language; no prompt or diarization |
| `elevenlabs` | `ELEVENLABS_API_KEY` | `scribe_v2` | Plain or JSON | Explicit only; one language; no prompt or diarization |
| `mistral` | `MISTRAL_API_KEY` | `voxtral-mini-latest` | `--diarize` (`json` segments) | Single `--lang`; no `--prompt`; preserves provider `speaker_id` labels |
| `gemini` | `GEMINI_API_KEY` | `gemini-transcribe-1` | `--diarize` (`diarization` + `wordTimestamp`) | Multi-`--lang` (BCP-47); `wordTimestamp` on `--diarize`/`--json`; no `--prompt`; 75 MB inline limit; WAV, MP3, AIFF, AAC, OGG, FLAC, MPEG, M4A, OPUS, WEBM |

## Provider Selection & Fallback

- **Single explicit `--provider <name>`** (e.g. `--provider openai`): pinned to that provider only; fails fast without falling back to another cloud provider. Use this when audio must stay with one specific provider.
- **Explicit chain `--provider p1,p2,...`** (e.g. `--provider groq,mistral,openai`): tries each distinct provider once in first-occurrence order. Any failed attempt can advance the chain, including incompatible options. Redacted warnings go to stderr. A timeout does not prove that the first provider did not process or bill the request. Pin one provider unless sending the recording to every candidate is authorized.
- **`--provider auto`** (default when omitted):
  1. Uses `STT_PROVIDER` if set (single provider or comma-separated chain).
  2. If `--model` matches a provider prefix (`gemini*` → `gemini`, `voxtral*` → `mistral`, `whisper-large*` / `distil-whisper*` → `groq`, `gpt-*` / `whisper-1` → `openai`), pins that provider.
  3. Otherwise detects which provider API keys are present (`OPENAI_API_KEY`, `GROQ_API_KEY`, `MISTRAL_API_KEY`, `GEMINI_API_KEY`), shuffles those available providers into a random order, and falls back through the rest if a key is expired, out of credits, or unavailable.

## CLI Options

- `--file`, `-f` — audio file path (or one positional argument).
- `--provider`, `-p` — `auto`, `openai`, `groq`, `mistral`, `gemini`, `elevenlabs`, `xai`, `local` (alone), or a comma-separated fallback list; default: `auto`.
- `--lang`, `--language`, `-l` — optional ISO-639-1 / BCP-47 language code (e.g. `ru`, `en-US`) or `auto`. Repeatable with OpenAI `gpt-transcribe` and Gemini.
- `--model`, `-m` — override provider model (`default` uses the provider default).
- `--prompt` — recognition context for names or domain vocabulary (OpenAI non-diarized and Groq only; not translation).
- `--diarize`, `-d` — output `[HH:MM:SS|speaker] text` segments preserving provider speaker labels without guessing identities. Accepts bare flag or `true`/`false`.
- `--json` — print the formatted provider JSON response on stdout.
- `--help`, `-h` — usage.

## Output & Errors

- Stdout contains only the UTF-8 transcript, diarized lines, or `--json` payload.
- Fallback notices and errors go to stderr (with API keys redacted) and nonzero exit status on failure; check exit status before trusting redirected output.
