---
name: openai-stt
description: Transcribe recorded audio or voice messages into text with OpenAI. Use when the request, workflow, or configuration selects OpenAI for speech recognition. Supports language hints and optional timestamped speaker labels. Not speech synthesis or translation.
---

# OpenAI STT

Run `scripts/transcribe.sh` relative to this skill directory. Requires Node.js 22+, Bash, internet access, and an exported `OPENAI_API_KEY`. The client sends the supplied audio to OpenAI's `/v1/audio/transcriptions` endpoint. Do not put the key in commands or logs, or upload audio the user did not authorize sending to OpenAI.

```bash
./scripts/transcribe.sh recording.ogg
./scripts/transcribe.sh --file recording.ogg --lang ru > transcript.txt
./scripts/transcribe.sh interview.m4a --lang ru --lang en --prompt "Product names: Divlet, Pi."
./scripts/transcribe.sh interview.m4a --diarize
./scripts/transcribe.sh interview.m4a --diarize --json > segments.json
```

- Default model: `gpt-transcribe`. Output is UTF-8 text on stdout; use `--json` for the provider response.
- `--lang` is an optional two-letter input-language hint. Repeat it with `gpt-transcribe` for multilingual audio. Without a hint OpenAI detects the language. `--model` overrides the model; `--prompt` supplies recognition context, not a translation request.
- `--diarize` uses `gpt-4o-transcribe-diarize`, which OpenAI has scheduled to retire on February 26, 2027. It prints start times and OpenAI speaker labels, not identities. Use `--json` to retain exact segment times and other metadata. Do not use `--prompt` with diarization.
- Audio limit: 25 MB per file. Supported extensions: FLAC, MP3, MP4, MPEG, MPGA, M4A, OGG, WAV, and WEBM. If a file exceeds the limit, compress it or split at natural pauses before sending it.
- Errors go to stderr with nonzero exit status. Check the exit status before delivering a redirected transcript. Do not silently retry with another provider.
