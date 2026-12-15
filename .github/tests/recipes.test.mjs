import assert from 'node:assert/strict';
import test from 'node:test';
import { checkRecipes } from './recipes.mjs';

test('Recipe contract drift fails before publication', () => {
  const run = (arg = 'dir:path', script = 'atlas.mjs', doc = 'check') => checkRecipes('.', 'semantic-atlas',
    '`semantic-atlas/' + doc + '`', new Map([['semantic-atlas/check', {
      args: [arg], template: `node {skill_dir}/scripts/${script} check {dir}`,
    }]]));
  run();
  assert.throws(() => run('path:path'), /missing argument/);
  assert.throws(() => run(undefined, 'gone.mjs'), /invalid target/);
  assert.throws(() => run(undefined, undefined, 'check-old'), /Recipe IDs differ/);
});
