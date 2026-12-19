// Verify the published layout without running arbitrary Recipe commands.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, writeFileSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

import { checkRecipes } from './recipes.mjs';
const temp = mkdtempSync(join(tmpdir(), 'skills pack '));
try {
  const [pack] = JSON.parse(execFileSync(process.execPath, [process.env.npm_execpath, 'pack', '--json', '--pack-destination', temp], { encoding: 'utf8' }));
  execFileSync('tar', ['-xzf', join(temp, pack.filename), '-C', temp]);
  const root = join(temp, 'package');
  const manifest = JSON.parse(readFileSync(join(root, 'package.json')));
  assert.equal(manifest.main, undefined);
  const adapter = manifest.exports['./pi-extension'];
  assert.equal(adapter, './pi-extension.js');
  assert.deepEqual(pack.files.map(f => f.path).filter(p => /^[^/]+\.js$/.test(p)), ['pi-extension.js']);
  const { default: register } = await import(pathToFileURL(join(root, adapter)));
  let paths;
  register({ getCommands: () => [], on: (_, discover) => { paths = discover().skillPaths; } });
  const skills = JSON.parse(readFileSync('package.json')).files.filter(p => p.endsWith('/'));
  assert.deepEqual(paths, skills.map(p => join(root, p, 'SKILL.md')));
  // Exercise npm's real bin links and package resolution with no network or lifecycle scripts.
  const cwd = join(temp, 'consumer');
  mkdirSync(cwd);
  writeFileSync(join(cwd, 'package.json'), '{"private":true}');
  execFileSync(process.execPath, [process.env.npm_execpath, 'install', '--offline', '--ignore-scripts', '--no-audit', '--no-fund', join(temp, pack.filename)], { cwd });
  execFileSync(process.execPath, ['--input-type=module', '-e', "import extension from '@llblab/skills/pi-extension'; import assert from 'node:assert/strict'; assert.equal(typeof extension, 'function'); await assert.rejects(import('@llblab/skills'), {code:'ERR_PACKAGE_PATH_NOT_EXPORTED'})"], { cwd });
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
    const tracked = execFileSync("git", ["ls-files", "-z", "--", skill], { encoding: "utf8" });
    for (const source of tracked.split("\0").filter(Boolean)) {
      assert.ok(readFileSync(source).equals(readFileSync(join(root, source))), source);
    }
    const entries = new Map();
    const prefix = skill + 'recipes/';
    for (const { path } of pack.files) {
      if (!path.startsWith(prefix) || !path.endsWith('.json')) continue;
      entries.set(skill + path.slice(prefix.length, -5), JSON.parse(readFileSync(join(root, path))));
    }
    checkRecipes(root, skill.slice(0, -1), readFileSync(join(root, skill, 'SKILL.md'), 'utf8'), entries);
    recipes += entries.size;
  }
  console.log(`Packed discovery: ${paths.length} skills, ${recipes} executable Recipe entrypoints, ${pack.files.length} files`);
} finally {
  rmSync(temp, { recursive: true, force: true });
}
