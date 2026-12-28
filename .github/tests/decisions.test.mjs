import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

function run(status, ...args) {
  const result = spawnSync(process.execPath, ['.github/tests/decisions.mjs', ...args], { encoding: 'utf8' });
  assert.equal(result.status, status, result.stderr || result.stdout);
  return result.stdout && JSON.parse(result.stdout);
}

test('each decision has a current owner and a standalone prompt without its rubric', () => {
  const { prompts, answers } = run(0, 'cards', 'HEAD');
  const manifest = JSON.parse(readFileSync('package.json', 'utf8'));
  const rows = [...readFileSync('.github/tests/decision-cases.md', 'utf8').matchAll(/^(\d+)\. (.+) => ([a-z-]+)$/gm)];
  assert.equal(rows.length, 12);
  for (const [, id, request, owner] of rows) {
    assert.ok(manifest.files.includes(`${owner}/`));
    assert.ok(prompts[id].endsWith(`\n\n${request}`));
    assert.doesNotMatch(prompts[id], /=>|Expected decisions|Release tabletop|same evidence as request/);
    assert.equal(answers[id], null);
  }
  run(2, 'cards', 'HEAD', '10', '10');
  run(2, 'cards', 'HEAD', '999');
});

test('comparison distinguishes regression from missing or mismatched evidence', t => {
  const dir = mkdtempSync(join(tmpdir(), 'decision-test-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const before = join(dir, 'before.json'), after = join(dir, 'after.json');
  const record = run(0, 'cards', 'HEAD', '11', '12');
  record.profile = 'synthetic';
  record.answers = { 11: 'motion-design', 12: 'frontend-design' };
  writeFileSync(before, JSON.stringify(record));
  function compare(status, patch) {
    writeFileSync(after, JSON.stringify({ ...record, ...patch }));
    return run(status, 'compare', before, after);
  }
  assert.deepEqual(compare(0, {}).map(row => row.candidate), ['hit', 'hit']);
  const rows = compare(1, { answers: { ...record.answers, 11: 'frontend-design' } });
  assert.equal(rows[0].baseline, 'hit');
  assert.equal(rows[0].candidate, 'miss');
  compare(2, { answers: { 11: 'motion-design' } });
  compare(2, { profile: 'other' });
  compare(2, { offered: [] });
  compare(2, { answers: { ...record.answers, 12: null } });
  compare(2, { prompts: { ...record.prompts, 12: 'leaked answer' } });
});
