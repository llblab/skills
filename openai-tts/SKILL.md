---
name: openai-tts
description: Generate spoken audio or narration from supplied text with OpenAI voices. Use when the request, workflow, or configuration selects OpenAI for text-to-speech or voiceover. Not audio transcription.
---

# OpenAI TTS

Run `scripts/say.sh` relative to this skill directory. Requires Node.js 24+, Bash, internet access, and an exported `OPENAI_API_KEY`. The client sends the supplied text and style instructions to the OpenAI Realtime API. Do not put the key in commands or logs, or send text the user did not authorize submitting to OpenAI.

```bash
./scripts/say.sh "Привет! Это проверка озвучки." --output hello.wav
./scripts/say.sh --file narration.txt --voice cedar --instructions "Говори спокойно, делая короткие паузы." --output narration.wav
printf '%s\n' 'Hello from OpenAI.' | ./scripts/say.sh --file - --output - > hello.wav
```

- Supply one text source: a positional argument, `--text`, or a UTF-8 `--file` (use `-` for stdin). The client limits a request to 4,000 Unicode code points; split longer scripts at natural boundaries.
- Default model: `gpt-realtime-2.1-mini` (override with `--model`, using a Realtime audio-output model). Default voice: `marin`. `--list-voices` shows built-in choices without contacting OpenAI. `--instructions` sets delivery style, not the words to read. The model is asked to read the text verbatim in its original language, but it is generative; listen back when exact wording matters.
- `--output` (also `--write-media`) is required. The client writes 24 kHz mono PCM WAV and refuses to replace an existing file. Use `--output -` for WAV bytes on stdout. Errors go to stderr with a nonzero exit status.
- To listen locally or make an MP3 with FFmpeg tools: `ffplay -nodisp -autoexit hello.wav` or `ffmpeg -n -i hello.wav hello.mp3`.
- Tell the listener this is an AI-generated voice when sharing the result. Do not silently retry with another provider.
