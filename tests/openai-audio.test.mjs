import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, truncateSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const stt = new URL("../openai-stt/scripts/transcribe.mjs", import.meta.url);
const tts = new URL("../openai-tts/scripts/say.mjs", import.meta.url);

function run(script, args, mock, input = "") {
  const preload = "data:text/javascript;base64," +
    Buffer.from('import assert from "node:assert/strict";\n' + mock).toString("base64");
  const result = spawnSync(process.execPath, ["--import", preload, fileURLToPath(script), ...args], {
    input,
    env: { ...process.env, OPENAI_API_KEY: "test-key-not-a-secret" },
    timeout: 5000,
  });
  assert.ifError(result.error);
  return result;
}

const noNetwork = 'globalThis.fetch = () => { throw new Error("unexpected network request"); };';
const mockStt = String.raw`
globalThis.fetch = async (url, { method, headers, body }) => {
  assert.equal(url, "https://api.openai.com/v1/audio/transcriptions");
  assert.equal(method, "POST");
  assert.equal(headers.Authorization, "Bearer test-key-not-a-secret");
  assert.equal(body.get("file").name, "sample.ogg");
  assert.equal(body.get("file").type, "audio/ogg");
  assert.equal(await body.get("file").text(), "fixture");
  if (body.get("model") === "gpt-transcribe") {
    assert.equal(body.get("response_format"), "json");
    assert.deepEqual(body.getAll("languages[]"), ["ru", "en"]);
    assert.equal(body.get("prompt"), "Pi");
    return Response.json({ text: "Привет, Pi." });
  }
  assert.equal(body.get("model"), "gpt-4o-transcribe-diarize");
  assert.equal(body.get("response_format"), "diarized_json");
  assert.equal(body.get("language"), "ru");
  assert.equal(body.get("chunking_strategy"), "auto");
  return Response.json({ text: "Привет!", segments: [{ text: "Привет!", speaker: "B", start: 63.25 }] });
};
`;

test("STT sends OpenAI-specific hints, preserves speaker labels, and rejects oversized input", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "openai-stt-test-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, "sample.ogg");
  writeFileSync(file, "fixture");

  const plain = run(stt, [file, "--lang", "ru", "--lang", "en", "--prompt", "Pi"], mockStt);
  assert.equal(plain.status, 0, plain.stderr.toString());
  assert.equal(plain.stdout.toString(), "Привет, Pi.\n");

  const labeled = run(stt, [file, "--diarize", "--lang", "ru"], mockStt);
  assert.equal(labeled.status, 0, labeled.stderr.toString());
  assert.equal(labeled.stdout.toString(), "[00:01:03|B] Привет!\n");

  truncateSync(file, 25_000_001);
  const oversized = run(stt, [file], noNetwork);
  assert.equal(oversized.status, 1);
  assert.match(oversized.stderr.toString(), /exceeds 25 MB/);
});

function mockTts(status) {
  return String.raw`
globalThis.WebSocket = class extends EventTarget {
  constructor(url, options) {
    super();
    assert.equal(url.href, "wss://api.openai.com/v1/realtime?model=gpt-realtime-2.1-mini");
    assert.equal(options.headers.Authorization, "Bearer test-key-not-a-secret");
    queueMicrotask(() => this.dispatchEvent(new Event("open")));
  }
  emit(data) {
    queueMicrotask(() => this.dispatchEvent(new MessageEvent("message", { data: JSON.stringify(data) })));
  }
  send(data) {
    const event = JSON.parse(data);
    switch (event.type) {
      case "session.update":
        assert.deepEqual(event.session.audio.output, { format: { type: "audio/pcm", rate: 24000 }, voice: "cedar" });
        assert.match(event.session.instructions, /Delivery style only: Warm tone/);
        this.emit({ type: "session.updated" });
        break;
      case "conversation.item.create":
        assert.deepEqual(event.item.content, [{ type: "input_text", text: "Привет, Pi!\n" }]);
        this.haveText = true;
        break;
      case "response.create":
        assert(this.haveText);
        this.emit({ type: "response.output_audio.delta", delta: "AQACAA==" });
        this.emit({ type: "response.done", response: { status: ${JSON.stringify(status)} } });
        break;
      default:
        assert.fail("Unexpected client event: " + event.type);
    }
  }
  close() {}
};
`;
}

test("TTS writes a WAV only after successful finalization; it never replaces an existing file", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "openai-tts-test-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const output = join(dir, "result.wav");
  const args = ["--file", "-", "--voice", "cedar", "--instructions", "Warm tone", "--output"];
  const input = "Привет, Pi!\n";

  const failed = run(tts, [...args, output], mockTts("incomplete"), input);
  assert.equal(failed.status, 1);
  assert.match(failed.stderr.toString(), /incomplete/);
  assert.throws(() => readFileSync(output), { code: "ENOENT" });

  const wav = run(tts, [...args, "-"], mockTts("completed"), input);
  assert.equal(wav.status, 0, wav.stderr.toString());
  assert.equal(wav.stdout.toString("ascii", 0, 4), "RIFF");
  assert.equal(wav.stdout.readUInt32LE(24), 24_000);
  assert.equal(wav.stdout.readUInt32LE(40), 4);
  assert.deepEqual([...wav.stdout.subarray(44)], [1, 0, 2, 0]);

  writeFileSync(output, "previous contents");
  const noSocket = 'globalThis.WebSocket = class { constructor() { throw new Error("unexpected network request"); } };';
  const existing = run(tts, [...args, output], noSocket, input);
  assert.equal(existing.status, 1);
  assert.match(existing.stderr.toString(), /Output already exists/);
  assert.equal(readFileSync(output, "utf8"), "previous contents");
});
