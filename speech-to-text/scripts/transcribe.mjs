#!/usr/bin/env node
import { accessSync, constants, statSync, realpathSync } from "node:fs";
import { open, readFile, stat } from "node:fs/promises";
import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { gunzipSync } from "node:zlib";
import { delimiter, join, resolve, basename, extname } from "node:path";
import { argv, env, stderr, stdout } from "node:process";
import { fileURLToPath, pathToFileURL } from "node:url";

// --- Constants ---

const PROVIDERS = {
  xai: { label: "xAI", envVar: "XAI_API_KEY", defaultModel: "grok-voice-transcribe-2.0", endpoint: "https://api.x.ai/v1/stt" },
  elevenlabs: { label: "ElevenLabs", envVar: "ELEVENLABS_API_KEY", defaultModel: "scribe_v2", endpoint: "https://api.elevenlabs.io/v1/speech-to-text" },
  gemini: {
    label: "Gemini",
    envVar: "GEMINI_API_KEY",
    endpoint: "https://generativelanguage.googleapis.com/v1beta/models",
    defaultModel: "gemini-transcribe-1",
    maxBytes: 75_000_000,
  },
  groq: {
    label: "Groq",
    envVar: "GROQ_API_KEY",
    endpoint: "https://api.groq.com/openai/v1/audio/transcriptions",
    defaultModel: "whisper-large-v3-turbo",
    speakerField: "speaker",
  },
  mistral: {
    label: "Mistral",
    envVar: "MISTRAL_API_KEY",
    endpoint: "https://api.mistral.ai/v1/audio/transcriptions",
    defaultModel: "voxtral-mini-latest",
    speakerField: "speaker_id",
  },
  openai: {
    label: "OpenAI",
    envVar: "OPENAI_API_KEY",
    endpoint: "https://api.openai.com/v1/audio/transcriptions",
    defaultModel: "gpt-transcribe",
    diarizeModel: "gpt-4o-transcribe-diarize",
    maxBytes: 25_000_000,
    speakerField: "speaker",
  },
};
const PROVIDER_ORDER = ["openai", "groq", "mistral", "gemini"];
const OPENAI_AUDIO_TYPES = new Map([
  [".flac", "audio/flac"],
  [".mp3", "audio/mpeg"],
  [".mp4", "video/mp4"],
  [".mpeg", "audio/mpeg"],
  [".mpga", "audio/mpeg"],
  [".m4a", "audio/mp4"],
  [".ogg", "audio/ogg"],
  [".wav", "audio/wav"],
  [".webm", "audio/webm"],
]);
const GENERAL_AUDIO_TYPES = new Map([
  ...OPENAI_AUDIO_TYPES,
  [".oga", "audio/ogg"],
]);
const GEMINI_AUDIO_TYPES = new Map([
  [".wav", "audio/wav"],
  [".mp3", "audio/mp3"],
  [".aiff", "audio/aiff"],
  [".aif", "audio/aiff"],
  [".aac", "audio/aac"],
  [".ogg", "audio/ogg"],
  [".oga", "audio/ogg"],
  [".flac", "audio/flac"],
  [".mpeg", "audio/mpeg"],
  [".mpga", "audio/mpeg"],
  [".m4a", "audio/m4a"],
  [".opus", "audio/opus"],
  [".webm", "audio/webm"],
]);
const TIMEOUT_MS = 180_000;

// --- CLI ---

function usage() {
  return [
    "Usage:",
    "  transcribe.sh --doctor   Inspect local prerequisites only; no provider requests",
    "  transcribe.sh <audio-file> [--provider auto|openai|groq|mistral|gemini|elevenlabs|xai|local|tinyasr|p1,p2] [--lang ru] [--model MODEL] [--prompt TEXT] [--diarize] [--json]",
    "  transcribe.sh --file <audio-file> [options]",
    "",
    "Providers (auto uses configured cloud keys, otherwise bundled TinyASR):",
    "  openai   OPENAI_API_KEY   default: gpt-transcribe (diarize: gpt-4o-transcribe-diarize)",
    "  groq     GROQ_API_KEY     default: whisper-large-v3-turbo",
    "  mistral  MISTRAL_API_KEY  default: voxtral-mini-latest",
    "  gemini   GEMINI_API_KEY   default: gemini-transcribe-1",
    "",
    "Explicit only: xai (XAI_API_KEY), elevenlabs (ELEVENLABS_API_KEY, scribe_v2) or local (whisper-cli, WHISPER_MODEL).",
    "Offline: tinyasr (TinyLID detects en/ru/uk unless --lang or TINYASR_LANG is set). Use 16 kHz mono PCM16 WAV or ffmpeg.",
    "Use local or tinyasr alone, never in a fallback list.",
    "A single explicit --provider pins that provider without fallback.",
    "Outputs only transcription text (or JSON with --json) on stdout.",
  ].join("\n");
}

function parseBooleanValue(flag, value) {
  if (value === "true") return true;
  if (value === "false") return false;
  throw new Error(`${flag} must be true or false`);
}

function parseProviderSpec(spec, label = "provider") {
  const normalized = spec.trim().toLowerCase();
  if (!normalized || normalized === "auto") return "auto";
  if (normalized === "local" || normalized === "tinyasr") return [normalized]; // Never mix local audio with cloud fallback.
  const parts = normalized.split(",").map((part) => part.trim());
  const seen = new Set();
  const list = [];
  for (const part of parts) {
    if (!part || !Object.hasOwn(PROVIDERS, part)) {
      throw new Error(`Invalid ${label}: ${spec} (expected auto, openai, groq, mistral, gemini, elevenlabs, xai, local or tinyasr alone, or a comma-separated cloud list)`);
    }
    if (!seen.has(part)) {
      seen.add(part);
      list.push(part);
    }
  }
  return list;
}

function parseArgs(args) {
  const options = {
    file: "",
    provider: "auto",
    languages: [],
    model: "",
    prompt: undefined,
    diarize: false,
    json: false,
    help: false,
  };
  let fileFromFlag = false;
  const positionals = [];
  let afterDoubleDash = false;
  for (let index = 0; index < args.length; index += 1) {
    const raw = args[index];
    if (afterDoubleDash) {
      positionals.push(raw);
      continue;
    }
    if (raw === "--") {
      afterDoubleDash = true;
      continue;
    }
    if (raw === "--help" || raw === "-h") {
      options.help = true;
      continue;
    }
    const eqIndex = raw.startsWith("-") ? raw.indexOf("=") : -1;
    const flag = eqIndex >= 0 ? raw.slice(0, eqIndex) : raw;
    const inlineValue = eqIndex >= 0 ? raw.slice(eqIndex + 1) : undefined;
    const consumeValue = (allowDashValue = false) => {
      if (inlineValue !== undefined) return inlineValue;
      const next = args[index + 1];
      if (next === undefined || (!allowDashValue && next.startsWith("--"))) {
        throw new Error(`Missing value for ${flag}`);
      }
      index += 1;
      return next;
    };
    if (flag === "--file" || flag === "-f") {
      const value = consumeValue(true);
      if (!value) throw new Error(`Missing value for ${flag}`);
      if (fileFromFlag) throw new Error("Provide exactly one audio file. See --help.");
      options.file = value;
      fileFromFlag = true;
      continue;
    }
    if (flag === "--provider" || flag === "-p") {
      const value = consumeValue().trim().toLowerCase();
      if (!value) throw new Error(`Missing value for ${flag}`);
      options.provider = value;
      continue;
    }
    if (flag === "--lang" || flag === "--language" || flag === "-l") {
      const value = consumeValue().trim();
      if (!value) throw new Error(`Missing value for ${flag}`);
      if (value !== "auto") options.languages.push(value);
      continue;
    }
    if (flag === "--model" || flag === "-m") {
      const value = consumeValue().trim();
      if (!value) throw new Error("--model must not be empty");
      options.model = value === "default" ? "" : value;
      continue;
    }
    if (flag === "--prompt") {
      options.prompt = consumeValue(true);
      continue;
    }
    if (flag === "--diarize" || flag === "-d") {
      if (inlineValue !== undefined) {
        options.diarize = parseBooleanValue(flag, inlineValue);
      } else if (args[index + 1] === "true" || args[index + 1] === "false") {
        options.diarize = parseBooleanValue(flag, args[index + 1]);
        index += 1;
      } else {
        options.diarize = true;
      }
      continue;
    }
    if (flag === "--json") {
      options.json = inlineValue !== undefined ? parseBooleanValue(flag, inlineValue) : true;
      continue;
    }
    if (raw.startsWith("-")) throw new Error(`Unknown option: ${raw}`);
    positionals.push(raw);
  }
  if (!options.help) {
    if (positionals.length + Number(fileFromFlag) !== 1) {
      throw new Error("Provide exactly one audio file. See --help.");
    }
    options.file ||= positionals[0];
  }
  parseProviderSpec(options.provider, "--provider");
  for (const hint of options.languages) {
    if (!/^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/.test(hint)) {
      throw new Error("--lang expects a language code (e.g. ru, en-US) or auto");
    }
  }
  return options;
}

// --- Provider Selection ---

function inferProviderFromModel(model) {
  const lower = model.toLowerCase();
  if (lower.startsWith("gemini")) return "gemini";
  if (lower.startsWith("voxtral")) return "mistral";
  if (lower.startsWith("whisper-large") || lower.startsWith("distil-whisper")) return "groq";
  if (lower.startsWith("gpt-") || lower === "whisper-1") return "openai";
  return undefined;
}

function shuffle(items, random = Math.random) {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1));
    [result[index], result[swapIndex]] = [result[swapIndex], result[index]];
  }
  return result;
}

function resolveProviders(options, processEnv = env, random = Math.random) {
  const explicit = parseProviderSpec(options.provider ?? "auto", "--provider");
  if (explicit !== "auto") return explicit;

  const envRaw = processEnv.STT_PROVIDER?.trim();
  if (envRaw) {
    const fromEnv = parseProviderSpec(envRaw, "STT_PROVIDER");
    if (fromEnv !== "auto") return fromEnv;
  }

  if (/\.tzf(?:\.gz)?$/i.test(options.model)) return ["tinyasr"];
  const configured = PROVIDER_ORDER.filter((provider) =>
    Boolean(processEnv[PROVIDERS[provider].envVar]?.trim()),
  );
  if (options.model) {
    const inferred = inferProviderFromModel(options.model);
    if (inferred) return [inferred];
    if (!configured.length) throw new Error("Specify --provider for a custom model");
    if (configured.length === 1) return configured;
    throw new Error("Specify --provider when using a custom --model with multiple API keys");
  }
  return configured.length ? shuffle(configured, random) : ["tinyasr"];
}

// --- Formatting & Validation ---

function parseDurationSeconds(value) {
  if (typeof value === "number") return value;
  const match = typeof value === "string" && value.trim().match(/^(\d+(?:\.\d+)?)s$/);
  return match ? Number(match[1]) : NaN;
}

function toIso6391Languages(hints, providerLabel) {
  return hints.map((hint) => {
    const primary = hint.split("-", 1)[0];
    if (!/^[a-z]{2}$/.test(primary)) {
      throw new Error(`${providerLabel} requires a two-letter ISO-639-1 --lang code (got ${hint})`);
    }
    return primary;
  });
}

function formatTime(seconds) {
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, Math.floor(seconds) % 60]
    .map((value) => String(value).padStart(2, "0"))
    .join(":");
}

function formatDiarizedSegments(segments, speakerField = "speaker", transcript) {
  const invalid = () => { throw new Error("Provider returned no usable speaker annotations"); };
  if (!Array.isArray(segments) || (!segments.length &&
      (typeof transcript !== "string" || transcript.trim()))) invalid();
  return segments.map((segment) => {
    const speaker = segment?.[speakerField];
    const validSpeaker = typeof speaker === "string" ? speaker.trim() : Number.isSafeInteger(speaker) && speaker >= 0;
    if (!validSpeaker || typeof segment?.text !== "string" || !segment.text.trim() ||
        !Number.isFinite(segment.start) || segment.start < 0) invalid();
    return `[${formatTime(segment.start)}|${speaker}] ${segment.text.trim()}`;
  }).join("\n");
}

function segmentOutput(result, speakerField, diarize, json) {
  const text = diarize
    ? formatDiarizedSegments(result.segments, speakerField, result.text)
    : result.text ?? "";
  return json ? JSON.stringify(result, null, 2) : text;
}

function guessMimeType(file, map = GENERAL_AUDIO_TYPES) {
  return map.get(extname(file).toLowerCase()) ?? "application/octet-stream";
}

async function readAudioFile(file) {
  let info;
  try {
    info = await stat(file);
  } catch {
    throw new Error(`Audio file not found: ${file}`);
  }
  if (!info.isFile() || !info.size) {
    throw new Error("Audio must be a non-empty regular file");
  }
  return readFile(file);
}

async function readErrorDetails(response) {
  const raw = await response.text().catch(() => "");
  if (!raw.trim()) return response.statusText || "";
  try {
    const parsed = JSON.parse(raw);
    const message = parsed?.error?.message ?? parsed?.message;
    if (typeof message === "string" && message.trim()) return message.trim();
  } catch {
    // Fall back to plain response text.
  }
  return raw.trim();
}

// --- TinyASR ---

const tinyHashes = {
  'tinylid.bin': 'fd4535843d26625a3267b5ca269e145007c62188da718672930bb409653e64bc',
  'tinyasr.wasm': 'feaf674f85b66ff80243397f3c10f103d5eef92ffae277490601ea45af2eb0e7',
  'silero_vad.onnx': 'f6f4407b41e05e277e7f5cfd9b9ae957b1dfe763c6076a934734c0b448e09b31',
  'en-ru-uk.tzf': '78ab8bfdf294829dcc804ec9403283bb9ce4e69483ea59812c49ea5934b7ee69',
};
const tinyAsset = name => fileURLToPath(new URL('../tinyasr/' + name, import.meta.url));
const tinyPaths = Object.keys(tinyHashes).map(tinyAsset);

async function tinyBundled(name) {
  const data = await readFile(tinyAsset(name));
  if (createHash('sha256').update(data).digest('hex') !== tinyHashes[name])
    throw new Error('TinyASR checksum mismatch: ' + name);
  return data;
}

// Read 16 kHz mono PCM16 directly; skip padded metadata chunks without buffering the recording.
async function pcmWav(input, push) {
  const header = Buffer.alloc(20);
  async function read(offset, length) {
    return (await input.read(header, 0, length, offset)).bytesRead === length;
  }
  if (!await read(0, 12) || header.toString('latin1', 0, 4) !== 'RIFF' ||
      header.toString('latin1', 8, 12) !== 'WAVE') return false;
  const limit = header.readUInt32LE(4) + 8;
  let format = false;
  for (let pos = 12; pos + 8 <= limit && await read(pos, 8);) {
    const id = header.toString('latin1', 0, 4), size = header.readUInt32LE(4);
    pos += 8;
    if (pos + size > limit) throw new Error('Invalid WAV chunk length');
    if (id === 'fmt ') {
      if (size < 16 || !await read(pos, 16)) throw new Error('Invalid WAV format');
      format = header.readUInt16LE(0) === 1 && header.readUInt16LE(2) === 1 &&
        header.readUInt32LE(4) === 16000 && header.readUInt16LE(12) === 2 && header.readUInt16LE(14) === 16;
    }
    if (id === 'data') {
      if (!format) return false;
      if (size % 2) throw new Error('Invalid PCM length');
      const buf = Buffer.alloc(32000);
      for (let offset = 0; offset < size; offset += buf.length) {
        const n = Math.min(buf.length, size - offset);
        if ((await input.read(buf, 0, n, pos + offset)).bytesRead !== n) throw new Error('Truncated WAV data');
        const pcm = Buffer.allocUnsafe(n * 2);
        for (let i = 0; i < n; i += 2) pcm.writeFloatLE(buf.readInt16LE(i) / 32768, i * 2);
        push(pcm);
      }
      return true;
    }
    pos += size + (size % 2);
  }
  return false;
}

// Only the selected local descriptor is readable by the demuxer. No URLs or playlists of files.
async function decodeTinyAudio(file, env, push) {
  const input = await open(file, 'r');
  try {
    if (await pcmWav(input, push)) return;
    const child = spawn('ffmpeg', ['-nostdin', '-v', 'error', '-xerror', '-protocol_whitelist', 'pipe',
      '-i', 'pipe:0', '-map', '0:a:0', '-ac', '1', '-ar', '16000', '-f', 'f32le', 'pipe:1'], {
      stdio: [input.fd, 'pipe', 'ignore'], env: { PATH: env.PATH ?? process.env.PATH },
    });
    const status = new Promise(resolve => {
      child.once('error', () => resolve('missing'));
      child.once('close', resolve);
    });
    try {
      let tail = Buffer.alloc(0);
      for await (const chunk of child.stdout) {
        const bytes = tail.length ? Buffer.concat([tail, chunk]) : chunk;
        const end = bytes.length - bytes.length % 4;
        if (end) push(bytes.subarray(0, end));
        tail = bytes.subarray(end);
      }
      const code = await status;
      if (code === 'missing') throw new Error('Use 16 kHz mono PCM16 WAV or install ffmpeg for this format');
      if (code !== 0 || tail.length) throw new Error('TinyASR audio decoding failed; try a local WAV file');
    } finally { if (child.exitCode === null) child.kill(); }
  } finally { await input.close(); }
}

async function transcribeTinyAsr(options, env) {
  const hint = options.languages[0] || env.TINYASR_LANG?.trim();
  const language = hint === 'auto' ? '' : hint;
  if (options.diarize) throw new Error('TinyASR does not support diarization');
  if (options.languages.length > 1 || (options.model && !language))
    throw new Error('TinyASR requires one model language: --lang or TINYASR_LANG');
  const { instance } = await WebAssembly.instantiate(await tinyBundled('tinyasr.wasm'), { env: { now: () => performance.now() / 1000 } });
  const x = instance.exports;
  // One instance per recording. Allocations can grow memory and invalidate previous views.
  const memory = () => Buffer.from(x.memory.buffer);
  function put(bytes) {
    const p = x.tinyasr_alloc(bytes.length);
    memory().set(bytes, p);
    return p;
  }
  function string(p) {
    const bytes = memory();
    return bytes.toString('utf8', p, bytes.indexOf(0, p));
  }
  const error = x.tinyasr_alloc(512);
  const data = options.model ? await readFile(options.model) : await tinyBundled('en-ru-uk.tzf');
  const asr = options.model?.endsWith('.gz') ? gunzipSync(data) : data;
  const vad = await tinyBundled('silero_vad.onnx');
  const a = put(asr), v = put(vad);
  const models = x.tinyasr_load(a, asr.length, v, vad.length, error, 512);
  x.tinyasr_dealloc(a, asr.length);
  if (!models) throw new Error(`TinyASR model: ${string(error)}`);
  function start(code) {
    const file = x.tinyasr_file_new(models, put(Buffer.from(code + '\0')), 0, error, 512);
    if (!file) throw new Error('TinyASR language: ' + string(error));
    if (options.prompt) x.tinyasr_file_set_context(file, 0, 0, put(Buffer.from(options.prompt + '\0')), 0);
    return file;
  }
  let file = language ? start(language) : 0;
  let lid, candidates, detected;
  if (!file) {
    const bytes = await tinyBundled('tinylid.bin');
    const ptr = put(bytes);
    lid = x.tinylid_load(ptr, bytes.length);
    x.tinyasr_dealloc(ptr, bytes.length);
    if (!lid || x.tinylid_set_vad(lid, v, vad.length) !== 0) throw new Error('TinyLID initialization failed');
    candidates = put(Buffer.from('en,ru,uk\0'));
    detected = x.tinyasr_alloc(32);
  }
  x.tinyasr_dealloc(v, vad.length);
  let skipped = 0;
  const words = [];
  function drain() {
    for (let p; (p = x.tinyasr_file_next(file));) {
      for (const word of JSON.parse(string(p))) {
        word.start += skipped;
        word.end += skipped;
        words.push(word);
      }
    }
  }
  function recognize(bytes) {
    const ptr = put(bytes);
    x.tinyasr_file_push(file, ptr, bytes.length / 4);
    x.tinyasr_dealloc(ptr, bytes.length);
    drain();
  }
  // Detect once, replay the identification window, then stream the rest directly.
  const second = 16000 * 4;
  const chunks = [];
  let buffered = 0;
  function identify() {
    const pending = Buffer.concat(chunks, buffered);
    chunks.length = 0;
    buffered = 0;
    const ptr = put(pending);
    const result = x.tinylid_detect(lid, ptr, pending.length / 4, candidates, detected, 32, 0);
    x.tinyasr_dealloc(ptr, pending.length);
    if (result < 0) throw new Error('TinyLID detection failed');
    if (!result) {
      // Retain a second across silent windows so speech at a boundary isn't cut.
      const offset = Math.max(0, pending.length - second);
      skipped += offset / second;
      chunks.push(pending.subarray(offset));
      buffered = pending.length - offset;
      return;
    }
    file = start(string(detected));
    x.tinylid_free(lid);
    recognize(pending);
  }
  await decodeTinyAudio(options.file, env, bytes => {
    if (file) return recognize(bytes);
    chunks.push(bytes);
    buffered += bytes.length;
    if (buffered >= 30 * second) identify();
  });
  if (!file && buffered) identify();
  if (!file) throw new Error('TinyLID detected no speech; try --lang for short clips');
  x.tinyasr_file_finish(file);
  drain();
  const text = words.map((w, i) => (i && !w.join ? ' ' : '') + w.text).join('').trim();
  if (!text) throw new Error('TinyASR detected no speech; check the recording and language');
  return options.json ? JSON.stringify({ text, language: string(x.tinyasr_file_lang(file)), words }, null, 2) : text;
}

// --- Cloud transcription ---

async function transcribeOpenAI(options, audio, key) {
  const config = PROVIDERS.openai;
  const model = options.model || (options.diarize ? config.diarizeModel : config.defaultModel);
  if (options.diarize && model !== config.diarizeModel) {
    throw new Error(`--diarize with OpenAI requires ${config.diarizeModel}`);
  }
  const diarize = options.diarize || model === config.diarizeModel;
  if (diarize && options.prompt !== undefined && options.prompt !== "") {
    throw new Error("OpenAI diarization does not support --prompt");
  }
  if (model !== config.defaultModel && options.languages.length > 1) {
    throw new Error(`Multiple --lang hints require OpenAI ${config.defaultModel}`);
  }
  const mimeType = OPENAI_AUDIO_TYPES.get(extname(options.file).toLowerCase());
  if (!mimeType) {
    throw new Error("Unsupported OpenAI audio extension. Use " + [...OPENAI_AUDIO_TYPES.keys()].join(", "));
  }
  if (audio.length > config.maxBytes) {
    throw new Error("Audio exceeds 25 MB; compress it or split it before retrying");
  }
  const form = new FormData();
  form.set("file", new Blob([audio], { type: mimeType }), basename(options.file));
  form.set("model", model);
  form.set("response_format", diarize ? "diarized_json" : "json");
  if (diarize) form.set("chunking_strategy", "auto");
  const languages = toIso6391Languages(options.languages, config.label);
  if (model === config.defaultModel) {
    for (const language of languages) form.append("languages[]", language);
  } else if (languages.length) {
    form.set("language", languages[0]);
  }
  if (options.prompt) form.set("prompt", options.prompt);

  const response = await fetch(config.endpoint, {
    method: "POST",
    headers: { Authorization: `Bearer ${key}` },
    body: form,
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) {
    const details = await readErrorDetails(response);
    throw new Error(`OpenAI API HTTP ${response.status}${details ? `: ${details}` : ""}`);
  }
  const result = await response.json().catch(() => null);
  if (typeof result?.text !== "string") throw new Error("OpenAI returned no transcription text");
  if (diarize && Array.isArray(result.segments) && result.segments.some(segment => typeof segment?.speaker !== "string")) {
    throw new Error("OpenAI returned no usable speaker annotations");
  }
  return segmentOutput(result, config.speakerField, diarize, options.json);
}

async function transcribeGroq(options, audio, key) {
  const config = PROVIDERS.groq;
  const model = options.model || config.defaultModel;
  if (options.languages.length > 1) {
    throw new Error("Groq accepts at most one --lang hint");
  }
  const form = new FormData();
  form.set("file", new Blob([audio], { type: guessMimeType(options.file) }), basename(options.file));
  form.set("model", model);
  form.set("response_format", options.diarize || options.json ? "verbose_json" : "text");
  const languages = toIso6391Languages(options.languages, config.label);
  if (languages.length) form.set("language", languages[0]);
  if (options.prompt) form.set("prompt", options.prompt);
  if (options.diarize) {
    form.set("diarize", "true");
    form.append("timestamp_granularities[]", "segment");
  }

  const response = await fetch(config.endpoint, {
    method: "POST",
    headers: { Authorization: `Bearer ${key}` },
    body: form,
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) {
    const details = await readErrorDetails(response);
    throw new Error(`Groq API HTTP ${response.status}${details ? `: ${details}` : ""}`);
  }
  if (!options.diarize && !options.json) return response.text();
  const result = await response.json().catch(() => null);
  if (!result || typeof result !== "object") throw new Error("Groq returned invalid JSON");
  return segmentOutput(result, config.speakerField, options.diarize, options.json);
}

async function transcribeMistral(options, audio, key) {
  const config = PROVIDERS.mistral;
  const model = options.model || config.defaultModel;
  if (options.languages.length > 1) {
    throw new Error("Mistral accepts at most one --lang hint");
  }
  if (options.prompt !== undefined && options.prompt !== "") {
    throw new Error("Mistral does not support --prompt");
  }
  const form = new FormData();
  form.set("file", new Blob([audio], { type: guessMimeType(options.file) }), basename(options.file));
  form.set("model", model);
  form.set("response_format", "json");
  const languages = toIso6391Languages(options.languages, config.label);
  if (languages.length) form.set("language", languages[0]);
  if (options.diarize) {
    form.set("diarize", "true");
    form.set("timestamp_granularities", "segment");
  }

  const response = await fetch(config.endpoint, {
    method: "POST",
    headers: { Authorization: `Bearer ${key}` },
    body: form,
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) {
    const details = await readErrorDetails(response);
    throw new Error(`Mistral API HTTP ${response.status}${details ? `: ${details}` : ""}`);
  }
  const result = await response.json().catch(() => null);
  if (!result || typeof result !== "object") throw new Error("Mistral returned invalid JSON");
  return segmentOutput(result, config.speakerField, options.diarize, options.json);
}

async function transcribeGemini(options, audio, key) {
  const config = PROVIDERS.gemini;
  const model = options.model || config.defaultModel;
  if (options.prompt !== undefined && options.prompt !== "") {
    throw new Error("Gemini does not support --prompt");
  }
  const mimeType = GEMINI_AUDIO_TYPES.get(extname(options.file).toLowerCase());
  if (!mimeType) {
    throw new Error("Unsupported Gemini audio extension. Use " + [...GEMINI_AUDIO_TYPES.keys()].join(", "));
  }
  if (audio.length > config.maxBytes) {
    throw new Error("Audio exceeds Gemini's 75 MB inline limit; compress it or split it before retrying");
  }
  const audioTranscriptionConfig = {};
  if (options.languages.length) audioTranscriptionConfig.languageCodes = options.languages;
  if (options.diarize) {
    audioTranscriptionConfig.diarization = true;
    audioTranscriptionConfig.wordTimestamp = true;
  } else if (options.json) {
    audioTranscriptionConfig.wordTimestamp = true;
  }
  const body = {
    contents: [
      {
        role: "user",
        parts: [{ inlineData: { mimeType, data: audio.toString("base64") } }],
      },
    ],
  };
  if (Object.keys(audioTranscriptionConfig).length > 0) {
    body.generationConfig = { audioTranscriptionConfig };
  }

  const endpoint = `${config.endpoint}/${encodeURIComponent(model)}:generateContent`;
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": key,
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) {
    const details = await readErrorDetails(response);
    throw new Error(`Gemini API HTTP ${response.status}${details ? `: ${details}` : ""}`);
  }
  const result = await response.json().catch(() => null);
  if (!result || typeof result !== "object") throw new Error("Gemini returned invalid JSON");
  if (options.json && !options.diarize) return JSON.stringify(result, null, 2);
  if (!Array.isArray(result.candidates) || !result.candidates.length) {
    const blockReason = result.promptFeedback?.blockReason;
    throw new Error(
      `Gemini returned no transcription text${blockReason ? ` (${blockReason})` : ""}`,
    );
  }
  const candidate = result.candidates[0];
  if (candidate?.finishReason && candidate.finishReason !== "STOP") throw new Error("Gemini transcription did not finish");
  const parts = candidate?.content?.parts ?? [];
  if (options.diarize) {
    const segments = parts.map(({ audioTranscription: audio }) => ({
      text: audio?.text,
      speaker: audio?.speakerLabel,
      start: parseDurationSeconds(Array.isArray(audio?.words) && audio.words[0]?.startOffset),
    }));
    const text = formatDiarizedSegments(segments);
    return options.json ? JSON.stringify(result, null, 2) : text;
  }
  return parts
    .map((part) => (part?.audioTranscription?.text ?? part?.text ?? "").trim())
    .filter(Boolean)
    .join(" ");
}

async function transcribeWithProvider(provider, options, audio, processEnv) {
  const config = PROVIDERS[provider];
  const key = processEnv[config.envVar]?.trim();
  if (!key) throw new Error(`${config.envVar} is required`);
  if (provider === "elevenlabs" || provider === "xai") {
    const xai = provider === "xai";
    if (options.prompt || options.diarize || options.languages.length > 1)
      throw new Error(config.label + " adapter accepts one language and no prompt or diarization");
    const form = new FormData();
    form.set("file", new Blob([audio], { type: guessMimeType(options.file) }), basename(options.file));
    form.set(xai ? "model" : "model_id", options.model || config.defaultModel);
    const [language] = toIso6391Languages(options.languages, config.label);
    if (language) form.set(xai ? "language" : "language_code", language);
    const response = await fetch(config.endpoint, {
      method: "POST", redirect: "error", headers: xai ? { Authorization: "Bearer " + key } : { "xi-api-key": key },
      body: form, signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) throw new Error(config.label + " API HTTP " + response.status);
    const result = await response.json();
    if (typeof result?.text !== "string") throw new Error(config.label + " returned no transcript");
    return options.json ? JSON.stringify(result, null, 2) : result.text;
  }
  if (provider === "openai") return transcribeOpenAI(options, audio, key);
  if (provider === "groq") return transcribeGroq(options, audio, key);
  if (provider === "mistral") return transcribeMistral(options, audio, key);
  return transcribeGemini(options, audio, key);
}

async function transcribe(options, processEnv = env, warn = (line) => stderr.write(`${line}\n`)) {
  const providers = resolveProviders(options, processEnv);
  if (providers[0] === "tinyasr") {
    if (!available(options.file, constants.R_OK)) throw new Error("Expected a readable local audio file");
    return transcribeTinyAsr(options, processEnv);
  }
  if (/\.tzf(?:\.gz)?$/i.test(options.model)) throw new Error("Use --provider tinyasr for .tzf models");
  if (providers[0] === "local") {
    if (options.json || options.diarize || options.prompt || options.languages.length > 1)
      throw new Error("Local whisper-cli supports plain transcription and one language only");
    const model = options.model || processEnv.WHISPER_MODEL;
    if (!model || !(await stat(model).catch(() => null))?.isFile())
      throw new Error("Local model missing: set WHISPER_MODEL or --model to a whisper.cpp model file");
    const file = resolve(options.file);
    if (!(await stat(file)).isFile()) throw new Error("Expected a local audio file");
    const [language] = toIso6391Languages(options.languages, "whisper-cli");
    const run = spawnSync("whisper-cli", ["-m", resolve(model), "-f", file, "-l", language || "auto", "-nt", "-np"], {
      encoding: "utf8", timeout: TIMEOUT_MS, maxBuffer: 8 * 1024 * 1024,
    });
    if (run.error?.code === "ENOENT") throw new Error("Local engine missing: install whisper-cli");
    if (run.error || run.status !== 0) throw new Error("Local whisper-cli failed; check model and audio format");
    return run.stdout.trim();
  }
  const audio = await readAudioFile(options.file);
  const failures = [];
  for (let index = 0; index < providers.length; index += 1) {
    const provider = providers[index];
    try {
      return await transcribeWithProvider(provider, options, audio, processEnv);
    } catch (error) {
      const reason = redactSecrets(error?.message ?? error, processEnv);
      failures.push({ provider, reason });
      const next = providers[index + 1];
      if (next) {
        warn(`STT: ${provider} failed (${reason}); falling back to ${next}`);
      }
    }
  }
  if (failures.length === 1) throw new Error(failures[0].reason);
  const summary = failures.map(({ provider, reason }) => `${provider} (${reason})`).join("; ");
  throw new Error(`All STT providers failed: ${summary}`);
}

function redactSecrets(message, processEnv = env) {
  let sanitized = String(message ?? "");
  for (const config of Object.values(PROVIDERS)) {
    const key = processEnv[config.envVar]?.trim();
    if (key) sanitized = sanitized.replaceAll(key, "[redacted]");
  }
  return sanitized;
}

function isDirectCliEntrypoint(metaUrl, entryPath) {
  if (!entryPath) return false;
  try {
    return realpathSync(fileURLToPath(metaUrl)) === realpathSync(entryPath);
  } catch {
    return metaUrl === pathToFileURL(entryPath).href;
  }
}

function available(file, mode) {
  try {
    accessSync(file, mode);
    return statSync(file).isFile();
  } catch { return false; }
}

function doctor() {
  const keys = Object.values(PROVIDERS).map(p => p.envVar);
  for (const key of keys) console.log(key, env[key]?.trim() ? "configured" : "missing");
  for (const engine of ["whisper-cli", "ffmpeg"]) {
    const binary = process.platform === "win32" ? engine + ".exe" : engine;
    const found = (env.PATH || "").split(delimiter).some(dir => dir && available(join(dir, binary), constants.X_OK));
    console.log(engine, found ? "found" : "missing");
  }
  console.log("WHISPER_MODEL", available(env.WHISPER_MODEL, constants.R_OK) ? "readable" : "missing or unreadable");
  for (const path of tinyPaths) console.log(basename(path), available(path, constants.R_OK) ? "readable" : "missing or unreadable");
  console.log("TINYASR_LANG", env.TINYASR_LANG?.trim() ? "configured" : "auto (TinyLID: en/ru/uk)");
  console.log("Inventory only; credentials, quota and engine behavior not tested.");
}

async function main() {
  if (argv.length === 3 && argv[2] === "--doctor") return doctor();
  const options = parseArgs(argv.slice(2));
  if (options.help) {
    stdout.write(`${usage()}\n`);
    return;
  }
  const output = await transcribe(options);
  stdout.write(output.endsWith("\n") ? output : `${output}\n`);
}

if (isDirectCliEntrypoint(import.meta.url, argv[1])) {
  try {
    await main();
  } catch (error) {
    stderr.write(`STT: ${redactSecrets(error?.message ?? error)}\n`);
    process.exitCode = 1;
  }
}

export { formatDiarizedSegments, parseArgs, redactSecrets, resolveProviders, shuffle, transcribe };
