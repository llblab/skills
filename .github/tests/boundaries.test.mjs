import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve, join } from 'node:path';
import { spawnSync } from 'node:child_process';

test('collection policy distinguishes internal, sibling and adapter imports', t => {
  const root = mkdtempSync(join(tmpdir(), 'skill boundaries '));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const name of ['a', 'b']) {
    mkdirSync(join(root, name));
    writeFileSync(join(root, name, 'lib.mjs'), 'export const x = 1;');
  }
  const check = () => spawnSync(process.execPath, ['domain-dag/scripts/validate-domain-dag.mjs', '--root', root, '--config', resolve('.github/domain-dag.json')], { encoding: 'utf8' });
  writeFileSync(join(root, 'a/main.mjs'), 'import "./lib.mjs";');
  const ok = check();
  assert.equal(ok.status, 0, ok.stdout);
  assert.match(ok.stdout, /local edges 1/);
  writeFileSync(join(root, 'a/main.mjs'), 'import "../b/lib.mjs";');
  writeFileSync(join(root, 'pi-extension.js'), 'import "./a/lib.mjs";');
  const bad = check();
  assert.equal(bad.status, 1, bad.stdout);
  assert.match(bad.stdout, /Keep skill packages independent/);
  assert.match(bad.stdout, /Discovery must not load/);
});
