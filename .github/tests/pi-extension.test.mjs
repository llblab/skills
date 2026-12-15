import test from 'node:test';
import assert from 'node:assert/strict';
import { basename, dirname } from 'node:path';
import { readdirSync, existsSync, readFileSync } from 'node:fs';
import register from '../../pi-extension.js';

test('discovery fills only unoccupied skill names and rechecks every hook', () => {
  const commands = [{ source: 'prompt', name: 'skill:skill-evolution' }];
  let discover;
  register({ getCommands: () => commands, on(event, handler) {
    assert.equal(event, 'resources_discover');
    discover = handler;
  } });
  const names = () => (discover()?.skillPaths ?? []).map(path => basename(dirname(path)));
  const manifest = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8'));
  const expected = manifest.files.filter(entry => entry.endsWith('/')).map(entry => entry.slice(0, -1));
  const root = new URL('../../', import.meta.url);
  const actual = readdirSync(root, { withFileTypes: true })
    .filter(d => d.isDirectory() && existsSync(new URL(d.name + '/SKILL.md', root)))
    .map(d => d.name);
  assert.deepEqual(actual.sort(), [...expected].sort(), 'source and package membership agree');
  assert.deepEqual(names(), expected);
  assert.ok(expected.includes('skill-evolution'));
  commands.push({ source: 'skill', name: 'skill:skill-evolution' });
  assert.deepEqual(names(), expected.filter(name => name !== 'skill-evolution'));
  commands.push(...expected.map(name => ({ source: 'skill', name: `skill:${name}` })));
  assert.equal(discover(), undefined);
  commands.length = 0;
  process.argv.push('--no-skills');
  try { assert.equal(discover(), undefined); } finally { process.argv.pop(); }
});
