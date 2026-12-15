#!/usr/bin/env node
import { accessSync, constants, statSync, realpathSync } from "node:fs";
import { readFile, stat } from "node:fs/promises";
import { spawnSync } from "node:child_process";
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
    "  transcribe.sh <audio-file> [--provider auto|openai|groq|mistral|gemini|elevenlabs|xai|local|p1,p2] [--lang ru] [--model MODEL] [--prompt TEXT] [--diarize] [--json]",
    "  transcribe.sh --file <audio-file> [options]",
    "",
    "Providers (auto discovers available keys and tries them in random order with fallback):",
    "  openai   OPENAI_API_KEY   default: gpt-transcribe (diarize: gpt-4o-transcribe-diarize)",
    "  groq     GROQ_API_KEY     default: whisper-large-v3-turbo",
    "  mistral  MISTRAL_API_KEY  default: voxtral-mini-latest",
    "  gemini   GEMINI_API_KEY   default: gemini-transcribe-1",
    "",
    "Explicit only: xai (XAI_API_KEY), elevenlabs (ELEVENLABS_API_KEY, scribe_v2) or local (whisper-cli, WHISPER_MODEL).",
    "Local cannot be combined with cloud providers.",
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
  if (normalized === "local") return ["local"]; // Never mix local audio with cloud fallback.
  const parts = normalized.split(",").map((part) => part.trim());
  const seen = new Set();
  const list = [];
  for (const part of parts) {
    if (!part || !Object.hasOwn(PROVIDERS, part)) {
      throw new Error(`Invalid ${label}: ${spec} (expected auto, openai, groq, mistral, gemini, elevenlabs, xai, local alone, or a comma-separated cloud list)`);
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

  const configured = PROVIDER_ORDER.filter((provider) =>
    Boolean(processEnv[PROVIDERS[provider].envVar]?.trim()),
  );
  if (options.model) {
    const inferred = inferProviderFromModel(options.model);
    if (inferred) return [inferred];
    if (configured.length === 1) return configured;
    throw new Error("Specify --provider when using a custom --model with multiple API keys");
  }
  if (configured.length > 0) return shuffle(configured, random);
  throw new Error("No automatic STT provider configured. Use --provider local, --provider xai or --provider elevenlabs explicitly, or enable auto. Set OPENAI_API_KEY, GROQ_API_KEY, MISTRAL_API_KEY, or GEMINI_API_KEY.");
}

// --- Formatting & Validation ---

function parseDurationSeconds(value) {
  if (typeof value === "number") return Number.isFinite(value) && value >= 0 ? value : 0;
  if (typeof value !== "string") return 0;
  const match = value.trim().match(/^(\d+(?:\.\d+)?)s$/);
  return match ? Number(match[1]) : 0;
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
  const safe = Number.isFinite(Number(seconds)) && Number(seconds) >= 0 ? Number(seconds) : 0;
  return [Math.floor(safe / 3600), Math.floor(safe / 60) % 60, Math.floor(safe) % 60]
    .map((value) => String(value).padStart(2, "0"))
    .join(":");
}

function formatDiarizedSegments(segments, speakerField = "speaker") {
  return segments
    .map((segment) => {
      const text = (segment?.text ?? "").trim();
      if (!text) return "";
      const speaker = segment?.[speakerField] || "Unknown speaker";
      return `[${formatTime(segment?.start)}|${speaker}] ${text}`;
    })
    .filter(Boolean)
    .join("\n");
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

// --- Transcription ---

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
  if (
    diarize &&
    (!Array.isArray(result.segments) ||
      (result.text.trim() && !result.segments.length) ||
      !result.segments.every(
        (segment) =>
          typeof segment?.text === "string" &&
          typeof segment.speaker === "string" &&
          segment.speaker.length > 0 &&
          Number.isFinite(segment.start) &&
          segment.start >= 0,
      ))
  ) {
    throw new Error("OpenAI returned no usable speaker annotations");
  }
  if (options.json) return JSON.stringify(result, null, 2);
  if (!diarize) return result.text;
  return formatDiarizedSegments(result.segments, config.speakerField);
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
  if (options.json) return JSON.stringify(result, null, 2);
  return formatDiarizedSegments(result.segments ?? [], config.speakerField) || result.text || "";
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
  if (options.json) return JSON.stringify(result, null, 2);
  if (options.diarize && Array.isArray(result.segments)) {
    return formatDiarizedSegments(result.segments, config.speakerField) || result.text || "";
  }
  return result.text ?? "";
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
  if (options.json) return JSON.stringify(result, null, 2);
  if (!Array.isArray(result.candidates) || !result.candidates.length) {
    const blockReason = result.promptFeedback?.blockReason;
    throw new Error(
      `Gemini returned no transcription text${blockReason ? ` (${blockReason})` : ""}`,
    );
  }
  const parts = result.candidates[0]?.content?.parts ?? [];
  if (options.diarize) {
    const lines = parts
      .map((part) => {
        const text = (part?.audioTranscription?.text ?? part?.text ?? "").trim();
        if (!text) return "";
        const speaker = part?.audioTranscription?.speakerLabel || "Unknown speaker";
        const start = parseDurationSeconds(part?.audioTranscription?.words?.[0]?.startOffset);
        return `[${formatTime(start)}|${speaker}] ${text}`;
      })
      .filter(Boolean);
    return lines.join("\n");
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
  for (const engine of ["whisper-cli"]) {
    const binary = process.platform === "win32" ? engine + ".exe" : engine;
    const found = (env.PATH || "").split(delimiter).some(dir => dir && available(join(dir, binary), constants.X_OK));
    console.log(engine, found ? "found" : "missing");
  }
  console.log("WHISPER_MODEL", available(env.WHISPER_MODEL, constants.R_OK) ? "readable" : "missing or unreadable");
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
