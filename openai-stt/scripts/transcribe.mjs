import { readFile, stat } from "node:fs/promises";
import { basename, extname } from "node:path";
import { parseArgs } from "node:util";

const DEFAULT_MODEL = "gpt-transcribe";
const DIARIZATION_MODEL = "gpt-4o-transcribe-diarize";
const MAX_BYTES = 25_000_000;
const AUDIO_TYPES = new Map([
  [".flac", "audio/flac"], [".mp3", "audio/mpeg"], [".mp4", "video/mp4"],
  [".mpeg", "audio/mpeg"], [".mpga", "audio/mpeg"], [".m4a", "audio/mp4"],
  [".ogg", "audio/ogg"], [".wav", "audio/wav"], [".webm", "audio/webm"],
]);
const USAGE = [
  "Usage: transcribe.sh <audio-file> [--lang ru] [--model MODEL] [--prompt TEXT] [--diarize] [--json]",
  "       transcribe.sh --file <audio-file> [options]",
  "Transcribes with OpenAI. Requires OPENAI_API_KEY. Default model: " + DEFAULT_MODEL + ".",
].join("\n");

function formatTime(seconds) {
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, Math.floor(seconds) % 60]
    .map((value) => String(value).padStart(2, "0")).join(":");
}

async function transcribe(file, options, key) {
  const languageHints = options.lang ?? [];
  const model = options.model ?? (options.diarize ? DIARIZATION_MODEL : DEFAULT_MODEL);
  if (!model.trim()) throw new Error("--model must not be empty");
  if (options.diarize && model !== DIARIZATION_MODEL) {
    throw new Error("--diarize requires " + DIARIZATION_MODEL);
  }
  const diarize = model === DIARIZATION_MODEL;
  if (diarize && options.prompt !== undefined) throw new Error("Diarization does not support --prompt");
  if (languageHints.some((hint) => !/^[a-z]{2}$/.test(hint))) {
    throw new Error("--lang expects a lowercase two-letter language code, e.g. ru");
  }
  if (model !== DEFAULT_MODEL && languageHints.length > 1) {
    throw new Error("Multiple --lang hints require " + DEFAULT_MODEL);
  }

  const mimeType = AUDIO_TYPES.get(extname(file).toLowerCase());
  if (!mimeType) throw new Error("Unsupported audio extension. Use " + [...AUDIO_TYPES.keys()].join(", "));
  const info = await stat(file);
  if (!info.isFile() || !info.size) throw new Error("Audio must be a non-empty regular file");
  if (info.size > MAX_BYTES) throw new Error("Audio exceeds 25 MB; compress it or split it before retrying");
  const audio = await readFile(file);
  if (audio.length > MAX_BYTES) throw new Error("Audio exceeds 25 MB; compress it or split it before retrying");
  const form = new FormData();
  form.set("file", new Blob([audio], { type: mimeType }), basename(file));
  form.set("model", model);
  form.set("response_format", diarize ? "diarized_json" : "json");
  if (diarize) form.set("chunking_strategy", "auto");
  if (model === DEFAULT_MODEL) {
    for (const language of languageHints) form.append("languages[]", language);
  } else if (languageHints.length) {
    form.set("language", languageHints[0]);
  }
  if (options.prompt) form.set("prompt", options.prompt);

  const response = await fetch("https://api.openai.com/v1/audio/transcriptions", {
    method: "POST",
    headers: { Authorization: "Bearer " + key },
    body: form,
    signal: AbortSignal.timeout(180_000),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok) {
    const details = result?.error?.message;
    throw new Error("OpenAI API HTTP " + response.status +
      (typeof details === "string" ? ": " + details : ""));
  }
  if (typeof result?.text !== "string") throw new Error("OpenAI returned no transcription text");
  if (diarize && (!Array.isArray(result.segments) ||
      (result.text.trim() && !result.segments.length) ||
      !result.segments.every((segment) => typeof segment?.text === "string" &&
        typeof segment.speaker === "string" && segment.speaker.length &&
        Number.isFinite(segment.start) && segment.start >= 0))) {
    throw new Error("OpenAI returned no usable speaker annotations");
  }
  if (options.json) return JSON.stringify(result, null, 2);
  if (!diarize) return result.text;
  return result.segments.filter((segment) => segment.text.trim())
    .map((segment) => "[" + formatTime(segment.start) + "|" + segment.speaker + "] " + segment.text.trim())
    .join("\n");
}

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      help: { type: "boolean", short: "h" },
      file: { type: "string", short: "f" },
      lang: { type: "string", short: "l", multiple: true },
      model: { type: "string", short: "m" },
      prompt: { type: "string" },
      diarize: { type: "boolean", short: "d" },
      json: { type: "boolean" },
    },
  });
  if (values.help) return console.log(USAGE);
  if (positionals.length + Number(values.file !== undefined) !== 1 || !(values.file ?? positionals[0])) {
    throw new Error("Provide exactly one audio file. See --help.");
  }
  const key = process.env.OPENAI_API_KEY?.trim();
  if (!key) throw new Error("OPENAI_API_KEY is required");
  const output = await transcribe(values.file ?? positionals[0], values, key);
  process.stdout.write(output.endsWith("\n") ? output : output + "\n");
}

try {
  await main();
} catch (error) {
  const key = process.env.OPENAI_API_KEY?.trim();
  const message = key ? error.message.replaceAll(key, "[redacted]") : error.message;
  console.error("OpenAI STT: " + message);
  process.exitCode = 1;
}
