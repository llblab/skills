---
name: speech-to-text
description: Transcribe audio or voice messages with local TinyASR (WASM), whisper.cpp or cloud providers. Supports fallback, language hints, prompts, JSON and timestamped speaker labels. Not synthesis or translation.
---

# Speech to Text

Optional pi-actors integration: run `actors_spawn recipe=speech-to-text/transcribe` with the appropriate `values`, or install with `actors_tool_register name=speech_to_text_transcribe from=speech-to-text/transcribe`. Reuse existing tools; check `callable_now` before invocation. Use `file` for authorized audio only. Cloud provider calls send audio off-device, may incur charges and may fall back to another provider.

Run `scripts/transcribe.sh` from this skill directory (client: `scripts/transcribe.mjs`). Requires Node.js 18+, Bash for the wrapper and, for cloud use, internet access and the exported key listed below for each selected provider. Never put keys in commands or logs or upload audio without authorization for that provider.

**Diagnostics:** Run `scripts/transcribe.sh --doctor` or `speech-to-text/doctor` with pi-actors. Reports key presence and local prerequisites, not account validity or quota. No requests, playback or downloads. Install with `actors_tool_register name=speech_to_text_doctor from=speech-to-text/doctor`.

## Offline transcription

Pin one offline provider; neither downloads files during transcription, uses API keys or falls back to the cloud. Do not mix them into lists.

**[TinyASR](https://github.com/dkaraush/tinyasr)** ships with its WebAssembly engine, TinyLID, Silero VAD and English/Russian/Ukrainian model in [tinyasr](tinyasr/NOTICE.md). Copy the entire skill directory, including those files. No Git, model download, cache, Rust or npm install is needed. Node.js 18+ alone reads 16 kHz mono PCM16 WAV. Other formats (including OGG voice messages) require `ffmpeg` on PATH. The Bash wrapper is optional.

```bash
node scripts/transcribe.mjs --provider tinyasr recording.wav
node scripts/transcribe.mjs --provider tinyasr --lang en --json recording.ogg
```

With pi-actors use the transcribe Recipe with `provider=tinyasr` and `lang=ru`. The client checks bundled file hashes before use. If the bundle is incomplete, restore it from the same release; there is no automatic download.

Without a language hint, TinyLID selects one language for the entire recording from English, Russian and Ukrainian. Short, mixed or unsupported speech can be misclassified. Set `--lang en`, `ru` or `uk` to bypass detection; a specific code overrides `TINYASR_LANG`. Custom models require a language. No diarization. For other languages pass a trusted compatible local `.tzf` or `.tzf.gz` via `--model`. JSON contains `text`, `language` and `words` with start/end in seconds. No detected speech is an error. For non-streamable media convert to a local WAV first.

**whisper.cpp:** Use `--provider local` with user-installed `whisper-cli`, a multilingual whisper.cpp model at `WHISPER_MODEL` (or `--model`) and local audio, preferably 16 kHz mono WAV. Accepts one language; no JSON, prompt or diarization. Pass `provider=local` in the Recipe.

## Usage

```bash
./scripts/transcribe.sh recording.ogg
./scripts/transcribe.sh --provider groq,mistral,openai --file recording.ogg --lang ru > transcript.txt
./scripts/transcribe.sh --provider openai interview.m4a --lang ru --lang en --prompt "Product names: Divlet, Pi."
./scripts/transcribe.sh --provider gemini meeting.ogg --diarize --lang ru-RU
./scripts/transcribe.sh --provider openai meeting.m4a --diarize --json > segments.json
```

## Providers

**Speaker labels:** Pass `--diarize` (`-d`, Recipe `diarize=true`) only when requested. Pin an authorized **Yes** provider below and omit `--model` unless the exact model supports diarization. For a chain, check every entry. These limits describe this client, not every feature of each vendor. If only offline processing is allowed, explain that speaker labels are unavailable; never upload audio or infer speakers from pauses or timestamps.

| Provider | Env var | Default model | Pass `--diarize`? | Notes |
| --- | --- | --- | --- | --- |
| `tinyasr` | None | `en-ru-uk.tzf` | No | Word timestamps only; TinyLID selects a language, not a speaker |
| `local` | `WHISPER_MODEL` | User's whisper.cpp model | No | Plain text only |
| `openai` | `OPENAI_API_KEY` | `gpt-transcribe` | Yes, switches to `gpt-4o-transcribe-diarize` only | [Retiring Feb 26, 2027](https://developers.openai.com/api/docs/guides/speech-to-text); at most one language and no prompt in this mode. Multi-`--lang` on `gpt-transcribe`; 25 MB limit; FLAC, MP3, MP4, MPEG, MPGA, M4A, OGG, WAV, WEBM |
| `groq` | `GROQ_API_KEY` | `whisper-large-v3-turbo` | Avoid for speaker separation: API accepts `diarize=true` but returned only `SPEAKER_00` on all 7 multi-speaker recordings tested | A `speaker` field in `verbose_json` does not prove distinct speakers. Single `--lang`; `--prompt` supported |
| `xai` | `XAI_API_KEY` | `grok-voice-transcribe-2.0` | No | Explicit only; plain or JSON, one language, no prompt |
| `elevenlabs` | `ELEVENLABS_API_KEY` | `scribe_v2` | No | Explicit only; plain or JSON, one language, no prompt |
| `mistral` | `MISTRAL_API_KEY` | `voxtral-mini-latest` | [Yes](https://docs.mistral.ai/api/endpoint/audio/transcriptions.md) | Single `--lang`; no `--prompt`; preserves provider `speaker_id` labels |
| `gemini` | `GEMINI_API_KEY` | `gemini-transcribe-1` | [Yes](https://ai.google.dev/gemini-api/docs/audio-transcription), up to 8 speakers and 15 minutes | Multi-`--lang` (BCP-47); `wordTimestamp` on `--diarize`/`--json`; no `--prompt`; 75 MB inline limit; WAV, MP3, AIFF, AAC, OGG, FLAC, MPEG, M4A, OPUS, WEBM |

## Provider Selection & Fallback

- **Single explicit `--provider <name>`** (e.g. `--provider openai`): pinned to that provider only; fails fast without falling back to another cloud provider. Use this when audio must stay with one specific provider.
- **Explicit chain `--provider p1,p2,...`** (e.g. `--provider groq,mistral,openai`): tries each distinct provider once in first-occurrence order. Any failed attempt can advance the chain, including incompatible options. Redacted warnings go to stderr. A timeout does not prove that the first provider did not process or bill the request. Pin one provider unless sending the recording to every candidate is authorized.
- **`--provider auto`** (default when omitted):
  1. Uses `STT_PROVIDER` if set (single provider or comma-separated chain).
  2. A `.tzf` or `.tzf.gz` model selects TinyASR. If `--model` matches a provider prefix (`gemini*` → `gemini`, `voxtral*` → `mistral`, `whisper-large*` / `distil-whisper*` → `groq`, `gpt-*` / `whisper-1` → `openai`), pins that provider.
  3. With no model override and no nonblank keys for the four automatic cloud providers, uses bundled TinyASR. A failed cloud request does not trigger offline recognition. Pin `--provider tinyasr` to guarantee offline operation even when keys exist.
  4. Otherwise detects which provider API keys are present (`OPENAI_API_KEY`, `GROQ_API_KEY`, `MISTRAL_API_KEY`, `GEMINI_API_KEY`), shuffles those available providers into a random order, and falls back through the rest if a key is expired, out of credits, or unavailable.

## CLI Options

- `--file`, `-f` — audio file path (or one positional argument).
- `--provider`, `-p` — `auto`, `openai`, `groq`, `mistral`, `gemini`, `elevenlabs`, `xai`, `local` or `tinyasr` (each alone), or a comma-separated fallback list; default: `auto`.
- `--lang`, `--language`, `-l` — optional ISO-639-1 / BCP-47 language code (e.g. `ru`, `en-US`) or `auto`. Repeatable with OpenAI `gpt-transcribe` and Gemini.
- `--model`, `-m` — override provider model (`default` uses the provider default).
- `--prompt` — recognition context for names or domain vocabulary (TinyASR vocabulary bias, OpenAI non-diarized or Groq; not translation).
- `--diarize`, `-d` — output `[HH:MM:SS|speaker] text` segments preserving provider speaker labels without guessing identities. Accepts bare flag or `true`/`false`. Missing or invalid speaker labels or start times fail the attempt even with `--json`; only an authorized fallback chain can try another provider.
- `--json` — print the formatted provider JSON response on stdout.
- `--help`, `-h` — usage.

## Output & Errors

- Stdout contains only the UTF-8 transcript, diarized lines, or `--json` payload.
- Fallback notices and errors go to stderr (with API keys redacted) and nonzero exit status on failure; check exit status before trusting redirected output.
