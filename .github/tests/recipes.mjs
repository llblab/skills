import assert from 'node:assert/strict';
import { statSync } from 'node:fs';
import { join } from 'node:path';

// Check the collection's conventions, not the full pi-actors grammar.
export function checkRecipes(root, owner, docs, recipes) {
  const ids = new Set(recipes.keys());
  const mentioned = new Set([...docs.matchAll(/(?:`|from=|recipe=)([a-z0-9-]+\/[a-z0-9_-]+)(?=`|\s)/g)]
    .map(m => m[1]).filter(id => id.startsWith(owner + '/')));
  assert.deepEqual(mentioned, ids, `${owner}: documented and packaged Recipe IDs differ`);
  for (const [id, { args, template }] of recipes) {
    const names = args.map(arg => arg.split(/[:=]/, 1)[0]);
    assert.equal(new Set(names).size, names.length, `${id}: duplicate argument`);
    const used = new Set([...template.matchAll(/\{(\w+)\}/g)].map(m => m[1]));
    used.delete('skill_dir');
    assert.deepEqual(used, new Set(names), `${id}: stale or missing argument`);
    const [, interpreter, script] = /^(?:(node|bash) )?\{skill_dir\}\/(scripts\/[\w.-]+)(?:\s|$)/.exec(template) ?? [];
    assert.ok(script, `${id}: review new command format`);
    const target = statSync(join(root, owner, script), { throwIfNoEntry: false });
    assert.ok(target?.isFile() && (interpreter || (target.mode & 0o100)), `${id}: invalid target ${script}`);
  }
}
