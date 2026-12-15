// Verify the published layout without running arbitrary Recipe commands.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const temp = mkdtempSync(join(tmpdir(), 'skills pack '));
try {
  const [pack] = JSON.parse(execFileSync(process.execPath, [process.env.npm_execpath, 'pack', '--json', '--pack-destination', temp], { encoding: 'utf8' }));
  execFileSync('tar', ['-xzf', join(temp, pack.filename), '-C', temp]);
  const root = join(temp, 'package');
  const manifest = JSON.parse(readFileSync(join(root, 'package.json')));
  assert.equal(manifest.main, './pi-extension.js');
  assert.deepEqual(pack.files.map(f => f.path).filter(p => /^[^/]+\.js$/.test(p)), ['pi-extension.js']);
  const { default: register } = await import(pathToFileURL(join(root, manifest.main)));
  let paths;
  register({ getCommands: () => [], on: (_, discover) => { paths = discover().skillPaths; } });
  const skills = JSON.parse(readFileSync('package.json')).files.filter(p => p.endsWith('/'));
  assert.deepEqual(paths, skills.map(p => join(root, p, 'SKILL.md')));
  // Exercise npm's real bin links and package resolution with no network or lifecycle scripts.
  const cwd = join(temp, 'consumer');
  mkdirSync(cwd);
  writeFileSync(join(cwd, 'package.json'), '{"private":true}');
  execFileSync(process.execPath, [process.env.npm_execpath, 'install', '--offline', '--ignore-scripts', '--no-audit', '--no-fund', join(temp, pack.filename)], { cwd });
  execFileSync(process.execPath, ['--input-type=module', '-e', "import extension from '@llblab/skills'; if (typeof extension !== 'function') process.exit(1)"], { cwd });
  const run = (name, ...args) => execFileSync(join(cwd, 'node_modules/.bin', name), args, { cwd, encoding: 'utf8' });
  assert.match(run('abcd-context', join(root, 'abcd-context/fixtures/abcd-project'), '--limit=0'), /^ABCD PASS errors=0/);
  writeFileSync(join(cwd, 'index.js'), 'export const value = 1;');
  assert.match(run('domain-dag', '--root', '.'), /Source files 1,/);
  let recipes = 0;
  for (const skill of skills) {
    const tracked = execFileSync("git", ["ls-files", "-z", "--", skill], { encoding: "utf8" });
    for (const source of tracked.split("\0").filter(Boolean)) {
      const file = source.slice(skill.length);
      if (!statSync(source).isFile()) continue;
      const packed = join(root, source);
      assert.ok(readFileSync(source).equals(readFileSync(packed)), source);
      if (!/^recipes[/\\].+\.json$/.test(file)) continue;
      const { template } = JSON.parse(readFileSync(packed));
      const script = /^\{skill_dir\}\/(scripts\/[\w.-]+)(?:\s|$)/.exec(template)?.[1];
      assert.ok(script, `Review new Recipe format: ${source}`);
      const target = statSync(join(root, skill, script));
      assert.ok(target.isFile() && (target.mode & 0o100), source);
      recipes++;
    }
  }
  console.log(`Packed discovery: ${paths.length} skills, ${recipes} executable Recipe entrypoints, ${pack.files.length} files`);
} finally {
  rmSync(temp, { recursive: true, force: true });
}
