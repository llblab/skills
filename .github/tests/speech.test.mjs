import { transcribe, resolveProviders, parseArgs as sttArgs } from '../../speech-to-text/scripts/transcribe.mjs';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import test from 'node:test';
import assert from 'node:assert/strict';
import { pcmToWav, synthesize, parseArgs, redactSecrets } from '../../text-to-speech/scripts/say.mjs';

test('doctor reports presence without disclosing configuration values', () => {
  for (const script of ['speech-to-text/scripts/transcribe.mjs','text-to-speech/scripts/say.mjs']) {
    const report = execFileSync(process.execPath, [script, '--doctor'], {
      env: { PATH: '', OPENAI_API_KEY: 'private-test', WHISPER_MODEL: 'private-path' }, encoding: 'utf8',
    });
    assert.match(report, /OPENAI_API_KEY configured/);
    assert.match(report, /ELEVENLABS_API_KEY missing/);
    assert.match(report, /(whisper-cli|espeak-ng) missing/);
    assert.doesNotMatch(report, /private-/);
  }
});

test('Gemini default preserves style and multipart PCM; STT pins or deduplicates fallback', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'speech-'));
  const file = join(dir, 'test.wav');
  const original = global.fetch;
  t.after(() => { global.fetch = original; rmSync(dir, {recursive:true, force:true}); });
  const env = { GEMINI_API_KEY:'gem-test', ELEVENLABS_API_KEY:'eleven-test', OPENAI_API_KEY:'open-test' };
  const reply = parts => Response.json({candidates:[{content:{parts}}]});
  global.fetch = async (_, init) => {
    assert.equal(init.headers['x-goog-api-key'], env.GEMINI_API_KEY);
    assert.deepEqual(JSON.parse(init.body).contents[0].parts[0], {text:'Да',speech_metadata:{style:'Calm'}});
    return reply(['AQI=', 'AwQ='].map(data => ({inlineData:{mimeType:'audio/L16;rate=24000',data}})));
  };
  const wav = await synthesize('Да', parseArgs(['--instructions','Calm']), env);
  assert.deepEqual([...wav.subarray(44)], [1,2,3,4]);
  writeFileSync(file, wav);
  const calls = [], notices = [];
  global.fetch = async (_, init) => {
    const key = init.headers['x-goog-api-key'] || init.headers['xi-api-key'];
    calls.push(key);
    if (key === env.GEMINI_API_KEY) return new Response('gem-test', {status:429});
    return Response.json({text:'Да'});
  };
  const run = name => transcribe(sttArgs(['--provider',name,file]),env, msg => notices.push(msg));
  await assert.rejects(run('gemini'), e => /429/.test(e.message) && !e.message.includes('gem-test'));
  assert.deepEqual(calls, ['gem-test']);
  assert.equal(await run('gemini,gemini,elevenlabs'), 'Да');
  assert.deepEqual(calls, ['gem-test','gem-test','eleven-test']);
  assert.equal(notices.length,1);
  assert.doesNotMatch(notices[0], /gem-test/);
  global.fetch = async () => reply([{audioTranscription:{text:'Да',speakerLabel:'A',words:[{startOffset:'2s'}]}}]);
  assert.equal(await transcribe(sttArgs(['--provider','gemini','--diarize',file]),env), '[00:00:02|A] Да');
});

test('offline requests reject cloud mixing and missing prerequisites before fetch', async t => {
  const original = global.fetch;
  let calls = 0;
  global.fetch = () => { calls++; throw Error('unexpected network'); };
  t.after(() => { global.fetch = original; });
  const env = { OPENAI_API_KEY: 'test', GEMINI_API_KEY: 'test' };
  const args = ['--provider', 'local', 'audio.wav'];
  assert.throws(() => sttArgs(['--provider', 'openai,local', 'audio.wav']), /Invalid/);
  await assert.rejects(transcribe(sttArgs(args), env), /Local model missing/);
  await assert.rejects(synthesize('тест', parseArgs(['--provider','local','--model','bad']), env), /eSpeak/);
  assert.equal(calls, 0);
});

test('TinyASR stays offline, including failures and explicit environment selection', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'tinyasr-'));
  const file = join(dir, 'sample.ogg');
  writeFileSync(file, 'fixture');
  const original = global.fetch;
  let requests = 0;
  global.fetch = () => { requests++; throw Error('unexpected network'); };
  t.after(() => { global.fetch = original; rmSync(dir, { recursive: true, force: true }); });
  const env = { PATH: '', STT_PROVIDER: 'tinyasr', OPENAI_API_KEY: 'test' };
  const run = (...args) => transcribe(sttArgs([file, ...args]), env);
  for (const list of ['tinyasr,openai', 'openai,tinyasr', 'tinyasr,local'])
    assert.throws(() => sttArgs([file, '--provider', list]), /Invalid/);
  assert.deepEqual(resolveProviders(sttArgs([file]), {}), ['tinyasr']);
  assert.deepEqual(resolveProviders(sttArgs([file, '--provider', 'auto', '--model', 'default']), { GROQ_API_KEY: ' ' }), ['tinyasr']);
  assert.deepEqual(resolveProviders(sttArgs([file]), { GROQ_API_KEY: 'test' }), ['groq']);
  assert.deepEqual(resolveProviders(sttArgs([file]), { OPENAI_API_KEY: 'test' }), ['openai']);
  assert.deepEqual(resolveProviders(sttArgs([file, '--provider', 'openai']), {}), ['openai']);
  assert.deepEqual(resolveProviders(sttArgs([file, '--model', 'gpt-transcribe']), {}), ['openai']);
  assert.deepEqual(resolveProviders(sttArgs([file, '--model', 'voice.tzf']), { GROQ_API_KEY: 'test' }), ['tinyasr']);
  assert.deepEqual(resolveProviders(sttArgs([file]), { STT_PROVIDER: 'local' }), ['local']);
  await assert.rejects(run('--model', 'custom.tzf'), /one model language/);
  await assert.rejects(run('--lang', 'ru', '--lang', 'en'), /one model language/);
  await assert.rejects(run('--lang', 'ru', '--diarize'), /diarization/);
  await assert.rejects(run('--provider', 'tinyasr', '--lang', 'ru'), /ffmpeg/);
  await assert.rejects(run('--provider', 'openai', '--model', 'test.tzf.gz'), /provider tinyasr/);
  const wav = pcmToWav(Buffer.alloc(32002), { sampleRate: 16000 });
  writeFileSync(file, wav);
  await assert.rejects(run('--lang', 'ru'), /detected no speech/);
  await assert.rejects(transcribe(sttArgs([file]), { PATH: '' }), /TinyLID detected no speech/);
  await assert.rejects(transcribe(sttArgs([file]), { PATH: '', TINYASR_LANG: 'uk' }), /TinyASR detected no speech/);
  writeFileSync(file, wav.subarray(0, -2));
  await assert.rejects(run('--lang', 'en'), /Truncated WAV/);
  assert.equal(requests, 0);
});

test('explicit OpenAI REST speech; no retries or silent provider changes', async t => {
  const env = { OPENAI_API_KEY: 'test-key', GEMINI_API_KEY: 'other-key' };
  const opts = parseArgs(['--provider=openai', '--instructions', 'Warm', '--voice', 'nova']);
  let calls = 0;
  const original = global.fetch;
  t.after(() => { global.fetch = original; });
  global.fetch = async (url, init) => {
    calls++;
    assert.equal(url, 'https://api.openai.com/v1/audio/speech');
    assert.equal(init.headers.Authorization, 'Bearer test-key');
    assert.deepEqual(JSON.parse(init.body), { input:'Привет', model:'gpt-4o-mini-tts', voice:'nova', instructions:'Warm', response_format:'pcm' });
    return new Response(new Uint8Array([0,1,2,3]), {headers:{'content-type':'audio/pcm'}});
  };
  const wav = await synthesize('Привет', opts, env);
  assert.equal(wav.readUInt32LE(24), 24000);
  assert.equal(wav.readUInt16LE(22), 1);
  assert.equal(wav.readUInt16LE(34), 16);
  assert.deepEqual([...wav.subarray(44)], [0,1,2,3]);
  await assert.rejects(synthesize('x', parseArgs([]), {OPENAI_API_KEY:'test'}), /GEMINI_API_KEY/);
  assert.equal(redactSecrets('test-key other-key',env), '[redacted] [redacted]');
  for (const [response, error] of [[new Response('test-key',{status:429}), /HTTP 429$/], [new Response('xx'), /audio type/], [new Response(new Uint8Array([1]),{headers:{'content-type':'audio/pcm'}}), /incomplete/]]) {
    global.fetch = async () => { calls++; return response; };
    await assert.rejects(synthesize('x',opts,env),error);
  }
  assert.equal(calls,4);
});

test('explicit xAI uses PCM and multipart Russian STT without auto selection', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'xai-'));
  const file = join(dir, 'voice.wav');
  const original = global.fetch;
  t.after(() => { global.fetch = original; rmSync(dir, {recursive:true, force:true}); });
  const env = { XAI_API_KEY:'fixture' };
  const endpoints = [];
  global.fetch = async (url, init) => {
    endpoints.push(url);
    assert.equal(init.headers.Authorization, 'Bearer fixture');
    if (init.body instanceof FormData) {
      assert.equal(init.body.get('language'), 'ru');
      assert.equal(init.body.get('model'), 'grok-voice-transcribe-2.0');
      assert.equal(init.body.get('file').size, 48);
      return Response.json({text:'Да'});
    }
    assert.deepEqual(JSON.parse(init.body), {text:'Да', voice_id:'eve', language:'auto', output_format:{codec:'pcm',sample_rate:24000}});
    return new Response(new Uint8Array(4), {headers:{'content-type':'audio/pcm'}});
  };
  assert.deepEqual(resolveProviders(sttArgs([file]), env), ['tinyasr']);
  const args = ['--provider','xai'];
  writeFileSync(file, await synthesize('Да',parseArgs(args),env));
  assert.equal(await transcribe(sttArgs([...args,'--lang','ru',file]),env),'Да');
  assert.deepEqual(endpoints,['https://api.x.ai/v1/tts','https://api.x.ai/v1/stt']);
});

test('ElevenLabs round trip with mocked PCM and Russian multipart transcription', async t => {
  const env = { ELEVENLABS_API_KEY: 'test' };
  const dir = mkdtempSync(join(tmpdir(), 'speech-'));
  const file = join(dir, 'voice.wav');
  const original = global.fetch;
  t.after(() => { global.fetch = original; rmSync(dir, {recursive:true, force:true}); });
  global.fetch = async (url, init) => {
    assert.equal(init.headers['xi-api-key'], 'test');
    if (init.body instanceof FormData) {
      assert.equal(url, 'https://api.elevenlabs.io/v1/speech-to-text');
      assert.equal(init.body.get('language_code'), 'ru');
      assert.equal(init.body.get('model_id'), 'scribe_v2');
      assert.equal(init.body.get('file').size, 48);
      return Response.json({text:'Привет'});
    }
    assert.equal(url, 'https://api.elevenlabs.io/v1/text-to-speech/voice_id?output_format=pcm_24000');
    assert.deepEqual(JSON.parse(init.body), {text:'Привет', model_id:'eleven_multilingual_v2'});
    return new Response(new Uint8Array(4), {headers:{'content-type':'application/octet-stream'}});
  };
  const args = ['--provider', 'elevenlabs'];
  await assert.rejects(synthesize('x', parseArgs(args), env), /VOICE_ID/);
  writeFileSync(file, await synthesize('Привет', parseArgs([...args,'--voice','voice_id']), env));
  assert.equal(await transcribe(sttArgs([...args, '--lang','ru',file]), env), 'Привет');
});

test('diarization validates before rendering or returning provider JSON', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'speech-'));
  const file = join(dir, 'test.wav');
  writeFileSync(file, pcmToWav(Buffer.alloc(2)));
  const original = global.fetch;
  t.after(() => { global.fetch = original; rmSync(dir, {recursive:true, force:true}); });
  const env = {OPENAI_API_KEY:'open-test', GROQ_API_KEY:'groq-test',
    MISTRAL_API_KEY:'mistral-test', GEMINI_API_KEY:'gem-test'};
  const notices = [];
  const run = (provider, ...flags) => transcribe(
    sttArgs([file,'--provider',provider,'--diarize',...flags]), env, msg => notices.push(msg));
  let response;
  global.fetch = async () => Response.json(response);
  const gemini = parts => ({candidates:[{content:{parts}}]});
  for (const provider of ['groq','mistral','gemini','openai']) {
    const field = provider === 'mistral' ? 'speaker_id' : 'speaker';
    const segment = (speaker, start) => provider === 'gemini'
      ? {audioTranscription:{text:'Yes', speakerLabel:speaker, words:[{startOffset:start}]}}
      : {text:'Yes', [field]:speaker, start};
    const payload = segments => provider === 'gemini' ? gemini(segments) : {text:'Yes', segments};
    const good = segment(provider === 'openai' ? '0' : 0, provider === 'gemini' ? '0s' : 0);
    response = payload([good]);
    assert.equal(await run(provider), '[00:00:00|0] Yes');
    assert.deepEqual(JSON.parse(await run(provider,'--json')), response);
    if (provider === 'openai') {
      response = payload([segment(0, 0)]);
      await assert.rejects(run(provider,'--json'), /annotations/);
    }
    if (provider === 'gemini') {
      response.candidates[0].finishReason = 'MAX_TOKENS';
      await assert.rejects(run(provider,'--json'), /did not finish/);
    }
    for (const bad of [[], [{text:'Yes'}], [good,segment(' ',0)], [segment({},0)], [segment(-1,0)],
      [segment('A',undefined)], [segment('A',-1)], [segment('A','2bad')]]) {
      response = payload(bad);
      for (const flags of [[],['--json']]) await assert.rejects(run(provider,...flags), /annotations/);
    }
    if (provider !== 'gemini') {
      response = {text:'',segments:[]};
      assert.equal(await run(provider),'');
      response = {text:'Yes',segments:[{...good,text:' '}]};
      await assert.rejects(run(provider,'--json'), /annotations/);
    }
  }
  assert.equal(notices.length,0);
  const replies = [{text:'Yes'}, {text:'Yes',segments:[{text:'Yes',speaker_id:'B',start:1}]}];
  global.fetch = async () => Response.json(replies.shift());
  const expected = replies[1];
  assert.deepEqual(JSON.parse(await run('groq,mistral','--json')), expected);
  assert.equal(notices.length,1);
});

test('Gemini validates each PCM or RIFF part, skipping padded metadata, not audio', async t => {
  const original = global.fetch;
  t.after(() => { global.fetch = original; });
  const part = (buffer, mimeType) => ({inlineData:{data:buffer.toString('base64'),mimeType}});
  let finishReason = 'STOP';
  const run = (...parts) => {
    global.fetch = async () => Response.json({candidates:[{finishReason,content:{parts}}]});
    return synthesize('x',parseArgs([]),{GEMINI_API_KEY:'fixture'});
  };
  const pcm = Buffer.from([1,2]);
  const wav = pcmToWav(pcm);
  const junk = Buffer.from('JUNK\x01\0\0\0x\0');
  const padded = Buffer.concat([wav.subarray(0,36), junk, wav.subarray(36), junk]);
  padded.writeUInt32LE(padded.length-8,4);
  assert.deepEqual(await run(part(padded,'audio/wav')), wav);
  assert.deepEqual(await run(part(padded),part(wav,'audio/wav'),part(pcm),
    part(pcm,'audio/L16;codec=pcm;rate=24000')),pcmToWav(Buffer.concat([pcm,pcm,pcm,pcm])));
  for (const offset of [4,16,20,22,24,28,32,34,40]) {
    const bad = Buffer.from(wav);
    bad[offset]++;
    await assert.rejects(run(part(bad,'audio/wav')), /WAV/);
    await assert.rejects(run(part(wav),part(bad)), /WAV/);
  }
  for (const bad of [part(padded.subarray(0,-1)),part(pcm,'audio/wav'),part(wav,'audio/L16'),
    part(pcm,'audio/mpeg'),part(pcm,'audio/L24'),part(pcm,'audio/L16;channels=2'),
    part(pcm,'audio/L16;rate=16000'),part(pcm,'audio/L16;rate=24000bad'),
    part(Buffer.alloc(1)),part(Buffer.alloc(0))]) {
    await assert.rejects(run(part(pcm),bad,bad), /Gemini/);
  }
  finishReason = 'MAX_TOKENS';
  await assert.rejects(run(part(wav,'audio/wav')), /did not finish/);
});
