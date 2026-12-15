// Verify the published layout without running arbitrary Recipe commands.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const temp = mkdtempSync(join(tmpdir(), 'skills pack '));
try {
  const [pack] = JSON.parse(execFileSync(process.execPath, [process.env.npm_execpath, 'pack', '--json', '--pack-destination', temp], { encoding: 'utf8' }));
  execFileSync('tar', ['-xzf', join(temp, pack.filename), '-C', temp]);
  const root = join(temp, 'package');
  const { default: register } = await import(pathToFileURL(join(root, 'p-extension.js')));
  const legacy = await import(pathToFileURL(join(root, 'index.js')));
  assert.equal(legacy.default, register, 'legacy extension path remains usable');
  let paths;
  register({ getCommands: () => [], on: (_, discover) => { paths = discover().skillPaths; } });
  const skills = JSON.parse(readFileSync('package.json')).files.filter(p => p.endsWith('/'));
  assert.deepEqual(paths, skills.map(p => join(root, p, 'SKILL.md')));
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
