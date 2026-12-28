// Verify the published layout without running arbitrary Recipe commands.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, readdirSync, mkdirSync, writeFileSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { checkRecipes } from './recipes.mjs';
const temp = mkdtempSync(join(tmpdir(), 'skills pack '));
try {
  const [pack] = JSON.parse(execFileSync(process.execPath, [process.env.npm_execpath, 'pack', '--json', '--pack-destination', temp], { encoding: 'utf8' }));
  const source = JSON.parse(readFileSync('package.json'));
  const skills = source.files.filter(p => p.endsWith('/')).sort();
  const tracked = execFileSync('git', ['ls-files', '-z', '--', ...skills], { encoding: 'utf8' }).split('\0').filter(Boolean);
  const expected = ['README.md', 'package.json', ...tracked].sort();
  assert.deepEqual(pack.files.map(f => f.path).sort(), expected, 'missing or unexpected package files');
  // Exercise npm's real bin links and package resolution with no network or lifecycle scripts.
  const cwd = join(temp, 'consumer');
  mkdirSync(cwd);
  writeFileSync(join(cwd, 'package.json'), '{"private":true}');
  execFileSync(process.execPath, [process.env.npm_execpath, 'install', '--offline', '--ignore-scripts', '--no-audit', '--no-fund', join(temp, pack.filename)], { cwd });
  const root = join(cwd, 'node_modules', source.name);
  const manifest = JSON.parse(readFileSync(join(root, 'package.json')));
  assert.deepEqual(manifest.files, source.files);
  assert.equal(manifest.main, undefined);
  assert.deepEqual(manifest.pi, { skills: ['./'] });
  assert.equal(manifest.exports['./pi-extension'], undefined);
  const discover = dir => readdirSync(dir, { withFileTypes: true })
    .filter(d => d.isDirectory() && existsSync(join(dir, d.name, 'SKILL.md')))
    .map(d => d.name + '/').sort();
  assert.deepEqual(discover('.'), skills, 'source and package membership agree');
  assert.ok(skills.includes('skill-evolution/'));
  assert.deepEqual(discover(root), skills, 'installed static skill directories');
  for (const path of tracked) {
    assert.ok(readFileSync(path).equals(readFileSync(join(root, path))), path);
  }
  for (const dir of skills) {
    const header = /^---\r?\n([\s\S]*?)\r?\n---\r?\n/.exec(readFileSync(join(root, dir, 'SKILL.md'), 'utf8'))?.[1];
    assert.equal(/^name: (\S+)$/m.exec(header)?.[1], dir.slice(0, -1), dir);
  }
  execFileSync(process.execPath, ['--input-type=module', '-e', `
    import assert from 'node:assert/strict';
    await assert.rejects(import('@llblab/skills'), { code: 'ERR_PACKAGE_PATH_NOT_EXPORTED' });
    await assert.rejects(import('@llblab/skills/pi-extension'), { code: 'ERR_MODULE_NOT_FOUND' });
    import { statSync } from 'node:fs';
    assert.ok(statSync(new URL(import.meta.resolve('@llblab/skills/skill-evolution/SKILL.md'))).isFile());
  `], { cwd });
  const run = (name, ...args) => execFileSync(join(cwd, 'node_modules/.bin', name), args, { cwd, encoding: 'utf8' });
  assert.match(run('abcd-context', join(root, 'abcd-context/fixtures/abcd-project'), '--limit=0'), /^ABCD PASS errors=0/);
  writeFileSync(join(cwd, 'index.js'), 'export const value = 1;');
  assert.match(run('domain-dag', '--root', '.'), /Source files 1,/);
  let recipes = 0;
  for (const skill of skills) {
    // Exercise each packed skill without its siblings. Reuse the installed link
    // and reachability checker, including for references behind other references.
    const standalone = mkdtempSync(join(temp, 'standalone-'));
    writeFileSync(join(standalone, 'AGENTS.md'), '# Standalone consumer\n');
    cpSync(join(root, skill), join(standalone, skill), { recursive: true });
    const report = run('abcd-context', standalone, '--limit=5');
    assert.match(report, /^ABCD PASS errors=0 .*links=scanned$/m, skill + ': ' + report);
    const entries = new Map();
    const prefix = skill + 'recipes/';
    for (const { path } of pack.files) {
      if (!path.startsWith(prefix) || !path.endsWith('.json')) continue;
      entries.set(skill + path.slice(prefix.length, -5), JSON.parse(readFileSync(join(root, path))));
    }
    checkRecipes(root, skill.slice(0, -1), readFileSync(join(root, skill, 'SKILL.md'), 'utf8'), entries);
    recipes += entries.size;
  }
  console.log(`Packed discovery: ${skills.length} skills, ${recipes} executable Recipe entrypoints, ${pack.files.length} files`);
} finally {
  rmSync(temp, { recursive: true, force: true });
}
