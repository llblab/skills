#!/usr/bin/env node
import { spawn, spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { accessSync, constants, statSync, realpathSync } from "node:fs";
import { mkdtemp, readFile, rm, stat, unlink, writeFile } from "node:fs/promises";
import { platform, tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { argv, env, stderr, stdin, stdout } from "node:process";
import { fileURLToPath, pathToFileURL } from "node:url";

// --- Constants ---

const LOCAL = { id: "local" };
const XAI = { id: "xai", envVar: "XAI_API_KEY", defaultVoice: "eve" };
const ELEVEN = { id: "elevenlabs", envVar: "ELEVENLABS_API_KEY", defaultModel: "eleven_multilingual_v2" };
const OPENAI = { id: "openai", envVar: "OPENAI_API_KEY", defaultModel: "gpt-4o-mini-tts", defaultVoice: "alloy" };
const PROVIDER = {
  id: "gemini",
  label: "Gemini",
  envVar: "GEMINI_API_KEY",
  endpoint: "https://generativelanguage.googleapis.com/v1beta/models",
  voicesEndpoint: "https://generativelanguage.googleapis.com/v1beta/voices",
  defaultModel: "gemini-3.8-flash-tts",
  defaultVoice: "Fola",
};
const FEATURED_VOICES = [
  "Zephyr", "Puck", "Charon", "Kore", "Fenrir", "Leda", "Orus", "Aoede",
  "Callirrhoe", "Autonoe", "Enceladus", "Iapetus", "Umbriel", "Algieba",
  "Despina", "Erinome", "Algenib", "Rasalgethi", "Laomedeia", "Achernar",
  "Alnilam", "Schedar", "Gacrux", "Pulcherrima", "Achird", "Zubenelgenubi",
  "Vindemiatrix", "Sadachbia", "Sadaltager", "Sulafat", "Fola",
];
const TIMEOUT_MS = 180_000;
const IS_WINDOWS = platform() === "win32";
const PLAYBACK_CANDIDATES = [
  { command: "ffplay", args: (file) => ["-nodisp", "-autoexit", "-v", "quiet", "-i", file] },
  { command: "mpv", args: (file) => ["--no-video", "--really-quiet", file] },
  { command: "vlc", args: (file) => ["--play-and-exit", "--intf", "dummy", file] },
  { command: "cvlc", args: (file) => ["--play-and-exit", "--intf", "dummy", file] },
  { command: "afplay", args: (file) => [file] },
  { command: "paplay", args: (file) => [file] },
  { command: "aplay", args: (file) => ["-q", file] },
  {
    command: "windows-default",
    label: "Windows default audio app",
    available: () => IS_WINDOWS && commandExists("powershell.exe"),
    launch: createWindowsDefaultPlaybackLaunch,
  },
];

// --- CLI ---

function usage() {
  return [
    "Usage:",
    "  say.sh --doctor   Inspect local prerequisites only; no provider requests",
    "  say.sh <text> --output <file.wav|-> [--voice VOICE] [--instructions STYLE] [--model MODEL]",
    "  say.sh (--text <text> | --file <path|->) [options]   # omit --output to play locally",
    "  say.sh --list-voices",
    "",
    `Provider: ${PROVIDER.label} (${PROVIDER.defaultModel}), key: ${PROVIDER.envVar}, default voice: ${PROVIDER.defaultVoice}.`,
    "Local: --provider local --voice ru (eSpeak NG and ffmpeg).",
    "xAI: --provider xai --voice eve (XAI_API_KEY).",
    "ElevenLabs: --provider elevenlabs --voice VOICE_ID (ELEVENLABS_API_KEY).",
    "Use --provider openai for gpt-4o-mini-tts (OPENAI_API_KEY, alloy). auto uses Gemini only.",
    "Output: 24 kHz mono 16-bit WAV. Requires Node.js 18+.",
  ].join("\n");
}

const OPTION_NAMES = new Set([
  "--help", "-h",
  "--list-voices", "-l",
  "--provider", "-p",
  "--text", "-t",
  "--file", "-f",
  "--voice", "-v",
  "--model", "-m",
  "--instructions", "--style",
  "--output", "-o", "--write-media",
]);

function isOptionArg(arg) {
  if (arg === "--") return true;
  if (arg.startsWith("--")) return true;
  const eq = arg.indexOf("=");
  return OPTION_NAMES.has(eq >= 0 ? arg.slice(0, eq) : arg);
}

function parseArgs(args) {
  const options = {
    provider: "auto",
    text: undefined,
    file: undefined,
    voice: "",
    model: "",
    instructions: "",
    output: undefined,
    listVoices: false,
    help: false,
    printPath: false,
  };
  if (args.length > 0 && !args.some(isOptionArg)) {
    options.text = args[0];
    options.output = args[1];
    options.printPath = true;
    return options;
  }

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
    if (raw === "--list-voices" || raw === "-l") {
      options.listVoices = true;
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
    if (flag === "--provider" || flag === "-p") {
      const value = consumeValue().trim().toLowerCase();
      if (!value) throw new Error(`Missing value for ${flag}`);
      options.provider = value;
      continue;
    }
    if (flag === "--text" || flag === "-t") {
      options.text = consumeValue(true);
      continue;
    }
    if (flag === "--file" || flag === "-f") {
      options.file = consumeValue(true);
      continue;
    }
    if (flag === "--voice" || flag === "-v") {
      const value = consumeValue().trim();
      options.voice = value === "default" ? "" : value;
      continue;
    }
    if (flag === "--model" || flag === "-m") {
      const value = consumeValue().trim();
      if (!value) throw new Error("--model must not be empty");
      options.model = value === "default" ? "" : value;
      continue;
    }
    if (flag === "--instructions" || flag === "--style") {
      options.instructions = consumeValue(true);
      continue;
    }
    if (flag === "--output" || flag === "-o" || flag === "--write-media") {
      if (options.output !== undefined) {
        throw new Error("Provide at most one --output / --write-media path");
      }
      options.output = consumeValue(true);
      continue;
    }
    if (raw.startsWith("-")) throw new Error(`Unknown option: ${raw}`);
    positionals.push(raw);
  }
  if (!options.help && !options.listVoices) {
    const sourceCount =
      positionals.length + Number(options.text !== undefined) + Number(options.file !== undefined);
    if (sourceCount > 1) {
      throw new Error("Provide at most one text source (<text>, --text, or --file).");
    }
    if (positionals.length === 1) options.text = positionals[0];
  }
  return options;
}

function resolveProvider(spec = "auto") {
  const normalized = String(spec).trim().toLowerCase();
  if (!normalized || normalized === "auto" || normalized === PROVIDER.id) return PROVIDER;
  if (normalized === LOCAL.id) return LOCAL;
  if (normalized === XAI.id) return XAI;
  if (normalized === ELEVEN.id) return ELEVEN;
  if (normalized === OPENAI.id) return OPENAI;
  throw new Error(`Unknown provider: ${spec} (expected auto, local, gemini, elevenlabs, xai or openai)`);
}

// --- Audio ---

function parsePcmMimeType(mimeType = "") {
  const [type, ...params] = mimeType.toLowerCase().split(";").map(part => part.trim());
  if (!["", "audio/l16", "audio/pcm", "audio/raw"].includes(type))
    throw new Error("Unsupported Gemini PCM type");
  for (const param of params) {
    if (!/^(?:rate\s*=\s*24000|channels\s*=\s*1|codec\s*=\s*pcm|bits\s*=\s*16)$/.test(param))
      throw new Error("Expected Gemini 24 kHz mono 16-bit PCM");
  }
  return { numChannels: 1, sampleRate: 24_000, bitsPerSample: 16 };
}

function createWavHeader(dataLength, { numChannels = 1, sampleRate = 24_000, bitsPerSample = 16 } = {}) {
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + dataLength, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(numChannels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write("data", 36);
  header.writeUInt32LE(dataLength, 40);
  return header;
}

function pcmToWav(pcm, options) {
  const bytesPerSample = (options?.bitsPerSample ?? 16) / 8;
  if (bytesPerSample > 1 && pcm.length % bytesPerSample !== 0) {
    throw new Error("Provider returned incomplete PCM samples");
  }
  // dataLength must describe decoded bytes, never the base64 string length.
  return Buffer.concat([createWavHeader(pcm.length, options), pcm]);
}

function isRiffWav(buffer) {
  return (
    buffer.length >= 12 &&
    buffer.toString("latin1", 0, 4) === "RIFF" &&
    buffer.toString("latin1", 8, 12) === "WAVE"
  );
}

function wavSamples(buffer) {
  const invalid = () => { throw new Error("Expected complete Gemini 24 kHz mono 16-bit PCM WAV"); };
  if (!isRiffWav(buffer) || buffer.readUInt32LE(4) + 8 !== buffer.length) invalid();
  const expected = createWavHeader(0).subarray(20, 36);
  let formatSeen = false;
  let samples;
  for (let offset = 12; offset < buffer.length;) {
    if (offset + 8 > buffer.length) invalid();
    const id = buffer.toString("latin1", offset, offset + 4);
    const size = buffer.readUInt32LE(offset + 4);
    const start = offset + 8;
    const end = start + size;
    offset = end + (size % 2); // RIFF pads odd chunks to a word boundary.
    if (offset > buffer.length) invalid();
    if (id === "fmt ") {
      if (formatSeen || !(size === 16 || (size === 18 && buffer.readUInt16LE(start + 16) === 0)) ||
          !buffer.subarray(start, start + 16).equals(expected)) invalid();
      formatSeen = true;
    } else if (id === "data") {
      if (!formatSeen || samples || !size || size % 2) invalid();
      samples = buffer.subarray(start, end);
    }
  }
  if (!samples) invalid();
  return samples;
}

// --- Provider ---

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

function buildVoiceConfig(voice) {
  // Custom and replicated voices use opaque ids; prebuilt names are case-sensitive names.
  return voice.startsWith("voice_") || voice.startsWith("voicekey_")
    ? { voice }
    : { prebuiltVoiceConfig: { voiceName: voice } };
}

function toWavBuffer(parts) {
  const audioParts = parts.filter(part => part?.inlineData !== undefined);
  if (!audioParts.length) return null;
  const samples = audioParts.map(({ inlineData: { data, mimeType = "" } }) => {
    if (typeof data !== "string" || !data) throw new Error("Missing Gemini audio data");
    const buffer = Buffer.from(data, "base64");
    if (buffer.toString("base64") !== data) throw new Error("Invalid Gemini audio base64");
    const type = mimeType.trim().toLowerCase();
    if (type === "audio/wav" || type === "audio/x-wav" ||
        (!type && buffer.toString("latin1", 0, 4) === "RIFF")) return wavSamples(buffer);
    parsePcmMimeType(type);
    if (buffer.toString("latin1", 0, 4) === "RIFF" || buffer.length % 2)
      throw new Error("Expected complete Gemini raw PCM samples");
    return buffer;
  });
  return pcmToWav(Buffer.concat(samples));
}

async function synthesizeGemini(text, options, key) {
  const model = options.model || PROVIDER.defaultModel;
  const voice = (options.voice || PROVIDER.defaultVoice).trim();
  const style = options.instructions.trim();
  const part = style ? { text, speech_metadata: { style } } : { text };
  const body = {
    contents: [{ role: "user", parts: [part] }],
    generationConfig: {
      temperature: 1,
      responseModalities: ["AUDIO"],
      speechConfig: { voiceConfig: buildVoiceConfig(voice) },
    },
  };
  const response = await fetch(
    `${PROVIDER.endpoint}/${encodeURIComponent(model)}:generateContent`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": key,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    },
  );
  if (!response.ok) {
    const details = await readErrorDetails(response);
    throw new Error(`${PROVIDER.label} API HTTP ${response.status}${details ? `: ${details}` : ""}`);
  }
  const result = await response.json().catch(() => null);
  if (!result || typeof result !== "object") throw new Error(`${PROVIDER.label} returned invalid JSON`);
  const candidate = result.candidates?.[0];
  if (candidate?.finishReason && candidate.finishReason !== "STOP") throw new Error("Gemini synthesis did not finish");
  const buffer = toWavBuffer(candidate?.content?.parts ?? []);
  if (!buffer) {
    const blockReason = result.promptFeedback?.blockReason;
    throw new Error(`${PROVIDER.label} returned no audio${blockReason ? ` (${blockReason})` : ""}`);
  }
  return buffer;
}

function localCommand(command, args, input) {
  const run = spawnSync(command, args, { input, timeout: TIMEOUT_MS, maxBuffer: 64 * 1024 * 1024 });
  if (run.error?.code === "ENOENT") throw new Error("Local engine missing: " + command);
  if (run.error || run.status !== 0 || !run.stdout.length) throw new Error(command + " failed or produced no output");
  return run.stdout;
}

async function synthesize(text, options, processEnv = env) {
  const config = resolveProvider(options.provider);
  if (config === LOCAL) {
    if (options.model || options.instructions) throw new Error("Local eSpeak NG accepts --voice, not --model or --instructions");
    const wav = localCommand("espeak-ng", ["--stdin", "--stdout", "-v", options.voice || "ru"], text);
    const pcm = localCommand("ffmpeg", ["-v", "error", "-protocol_whitelist", "pipe", "-f", "wav", "-i", "pipe:0", "-ar", "24000", "-ac", "1", "-f", "s16le", "pipe:1"], wav);
    return pcmToWav(pcm);
  }
  const key = processEnv[config.envVar]?.trim();
  if (!key) throw new Error(`${config.envVar} is required`);
  if (config === PROVIDER) return synthesizeGemini(text, options, key);
  const model = options.model || config.defaultModel;
  const instructions = options.instructions?.trim();
  if (config === XAI) {
    if (instructions || options.model) throw new Error("xAI adapter accepts --voice, not --model or --instructions");
    const response = await fetch("https://api.x.ai/v1/tts", {
      method: "POST", redirect: "error", signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
      body: JSON.stringify({ text, voice_id: options.voice || config.defaultVoice, language: "auto",
        output_format: { codec: "pcm", sample_rate: 24000 } }),
    });
    return readPcm(response, "xAI");
  }
  if (config === ELEVEN) {
    if (!/^[\w-]+$/.test(options.voice || "")) throw new Error("ElevenLabs requires --voice VOICE_ID");
    if (instructions) throw new Error("ElevenLabs adapter does not support --instructions");
    const response = await fetch("https://api.elevenlabs.io/v1/text-to-speech/" + options.voice + "?output_format=pcm_24000", {
      method: "POST", redirect: "error", signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { "xi-api-key": key, "Content-Type": "application/json" },
      body: JSON.stringify({ text, model_id: model }),
    });
    return readPcm(response, "ElevenLabs");
  }
  if (instructions && /^tts-1(-hd)?$/.test(model)) throw new Error("tts-1 models do not support instructions");
  const response = await fetch("https://api.openai.com/v1/audio/speech", {
    method: "POST", redirect: "error", signal: AbortSignal.timeout(TIMEOUT_MS),
    headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
    body: JSON.stringify({ model, input: text, voice: options.voice || config.defaultVoice,
      response_format: "pcm", instructions: instructions || undefined }),
  });
  return readPcm(response, "OpenAI");
}

async function readPcm(response, provider) {
  if (!response.ok) throw new Error(provider + " API HTTP " + response.status);
  const mime = response.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  if (!["audio/pcm", "audio/raw", "application/octet-stream"].includes(mime))
    throw new Error(provider + " returned unexpected audio type");
  const pcm = Buffer.from(await response.arrayBuffer());
  if (!pcm.length || isRiffWav(pcm)) throw new Error("Expected raw PCM from " + provider);
  return pcmToWav(pcm);
}

// --- Voices ---

async function listVoices(key) {
  if (!key) return FEATURED_VOICES;
  const response = await fetch(`${PROVIDER.voicesEndpoint}?pageSize=100`, {
    headers: { "x-goog-api-key": key },
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) return FEATURED_VOICES;
  const data = await response.json().catch(() => null);
  if (!Array.isArray(data?.voices) || !data.voices.length) return FEATURED_VOICES;
  return data.voices;
}

// --- Playback ---

function commandExists(command) {
  const result = IS_WINDOWS
    ? spawnSync("where", [command], { stdio: "ignore", windowsHide: true })
    : spawnSync("sh", ["-c", 'command -v "$1" >/dev/null 2>&1', "check-command", command], {
        stdio: "ignore",
      });
  return result.status === 0;
}

function selectPlaybackCommand() {
  return PLAYBACK_CANDIDATES.find((candidate) =>
    candidate.available ? candidate.available() : commandExists(candidate.command),
  );
}

async function createWindowsDefaultPlaybackLaunch(outputPath, temporaryBase) {
  const info = await stat(outputPath);
  const seconds = Math.min(Math.max(Math.ceil(info.size / (24_000 * 2)) + 30, 120), 3600);
  return {
    command: "powershell.exe",
    args: [
      "-NoProfile",
      "-ExecutionPolicy",
      "Bypass",
      "-Command",
      "$file=$args[0]; $dir=$args[1]; $delay=[int]$args[2]; Start-Process -FilePath $file; Start-Sleep -Seconds $delay; Remove-Item -LiteralPath $file -Force -ErrorAction SilentlyContinue; Remove-Item -LiteralPath $dir -Force -ErrorAction SilentlyContinue",
      outputPath,
      temporaryBase,
      String(seconds),
    ],
  };
}

function createBlockingPlaybackLaunch(player, outputPath, temporaryBase) {
  if (IS_WINDOWS) {
    return {
      command: "powershell.exe",
      args: [
        "-NoProfile",
        "-ExecutionPolicy",
        "Bypass",
        "-Command",
        "$file=$args[0]; $dir=$args[1]; $cmd=$args[2]; $playerArgs=@(); if ($args.Length -gt 3) { $playerArgs=$args[3..($args.Length-1)] }; & $cmd @playerArgs; Remove-Item -LiteralPath $file -Force -ErrorAction SilentlyContinue; Remove-Item -LiteralPath $dir -Force -ErrorAction SilentlyContinue",
        outputPath,
        temporaryBase,
        player.command,
        ...player.args(outputPath),
      ],
    };
  }
  return {
    command: "sh",
    args: [
      "-c",
      'file="$1"; dir="$2"; shift 2; "$@"; rm -f "$file"; rmdir "$dir" 2>/dev/null || true',
      "tts-direct-player",
      outputPath,
      temporaryBase,
      player.command,
      ...player.args(outputPath),
    ],
  };
}

async function playDetached(buffer) {
  const player = selectPlaybackCommand();
  if (!player) {
    const names = PLAYBACK_CANDIDATES.map((candidate) => candidate.label || candidate.command);
    throw new Error(
      `No WAV playback command found. Save audio with --output or install one of: ${names.join(", ")}.`,
    );
  }
  const temporaryBase = await mkdtemp(join(tmpdir(), "tts-direct-"));
  const outputPath = join(temporaryBase, `tts-${randomBytes(6).toString("hex")}.wav`);
  try {
    await writeFile(outputPath, buffer);
    const launch = player.launch
      ? await player.launch(outputPath, temporaryBase)
      : createBlockingPlaybackLaunch(player, outputPath, temporaryBase);
    spawn(launch.command, launch.args, { detached: true, stdio: "ignore", windowsHide: true }).unref();
  } catch (error) {
    await rm(temporaryBase, { recursive: true, force: true }).catch(() => {});
    throw error;
  }
}

// --- Input & Secrets ---

async function readInputText(options) {
  if (options.file !== undefined) {
    if (options.file === "-" || options.file === "/dev/stdin") {
      let input = "";
      for await (const chunk of stdin.setEncoding("utf8")) input += chunk;
      return input;
    }
    return readFile(options.file, "utf8");
  }
  if (options.text !== undefined) return options.text;
  if (stdin.isTTY) return "";
  let input = "";
  for await (const chunk of stdin.setEncoding("utf8")) input += chunk;
  return input;
}

function redactSecrets(message, processEnv = env) {
  let result = String(message ?? "");
  for (const provider of [PROVIDER, OPENAI, ELEVEN, XAI]) {
    const key = processEnv[provider.envVar]?.trim();
    if (key) result = result.replaceAll(key, "[redacted]");
  }
  return result;
}

function isDirectCliEntrypoint(metaUrl, entryPath) {
  if (!entryPath) return false;
  try {
    return realpathSync(fileURLToPath(metaUrl)) === realpathSync(entryPath);
  } catch {
    return metaUrl === pathToFileURL(entryPath).href;
  }
}

// --- Entrypoint ---

function available(file, mode) {
  try {
    accessSync(file, mode);
    return statSync(file).isFile();
  } catch { return false; }
}

function doctor() {
  const keys = [PROVIDER, OPENAI, ELEVEN, XAI].map(p => p.envVar);
  for (const key of keys) console.log(key, env[key]?.trim() ? "configured" : "missing");
  for (const engine of ["espeak-ng", "ffmpeg"]) {
    const binary = process.platform === "win32" ? engine + ".exe" : engine;
    const found = (env.PATH || "").split(delimiter).some(dir => dir && available(join(dir, binary), constants.X_OK));
    console.log(engine, found ? "found" : "missing");
  }
  console.log("Inventory only; credentials, quota and engine behavior not tested.");
}

async function main() {
  if (argv.length === 3 && argv[2] === "--doctor") return doctor();
  const options = parseArgs(argv.slice(2));
  if (options.help) {
    stdout.write(`${usage()}\n`);
    return;
  }
  if (options.listVoices) {
    if (resolveProvider(options.provider) === LOCAL) {
      stdout.write(localCommand("espeak-ng", ["--voices"], ""));
      return;
    }
    if (resolveProvider(options.provider) === XAI) {
      console.log(XAI.defaultVoice);
      return;
    }
    if (resolveProvider(options.provider) === ELEVEN) throw new Error("Select an available voice ID in your ElevenLabs account");
    const voices = resolveProvider(options.provider) === OPENAI
      ? ["alloy", "coral", "nova", "onyx", "sage", "shimmer"]
      : await listVoices(env[PROVIDER.envVar]?.trim());
    stdout.write(
      `${typeof voices[0] === "string" ? voices.join("\n") : JSON.stringify(voices, null, 2)}\n`,
    );
    return;
  }
  const text = await readInputText(options);
  if (!text.trim()) throw new Error("Text must not be empty");
  const wav = await synthesize(text, options);
  if (options.output === "-") {
    stdout.write(wav);
    return;
  }
  if (options.output) {
    await writeFile(options.output, wav);
    if (options.printPath) stdout.write(`${options.output}\n`);
    return;
  }
  await playDetached(wav);
  stdout.write(text.endsWith("\n") ? text : `${text}\n`);
}

if (isDirectCliEntrypoint(import.meta.url, argv[1])) {
  try {
    await main();
  } catch (error) {
    stderr.write(`TTS: ${redactSecrets(error?.message ?? error)}\n`);
    process.exitCode = 1;
  }
}

export { createWavHeader, parseArgs, parsePcmMimeType, pcmToWav, redactSecrets, resolveProvider, synthesize };
