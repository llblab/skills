import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { deepStrictEqual, ok } from 'node:assert/strict';

const read = path => readFileSync(path, 'utf8').replaceAll('\r\n', '\n');
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
const section = read(new URL('decision-cases.md', import.meta.url)).split('## Requests\n')[1].split('## Expected decisions')[0];
const cases = new Map();
for (const line of section.split('\n').filter(line => /^\d/.test(line))) {
  const [, id, request, owner] = /^(\d+)\. (.+) => ([a-z-]+)$/.exec(line) ?? [];
  ok(id && !cases.has(id), `Invalid or duplicate case: ${line}`);
  cases.set(id, { request, owner });
}

function cards(ref, ids) {
  const commit = git('rev-parse', '--verify', '--end-of-options', `${ref}^{commit}`);
  const show = path => git('show', `${commit}:${path}`);
  const catalog = {};
  for (const dir of JSON.parse(show('package.json')).files) {
    if (!/^[a-z0-9-]+\/$/.test(dir)) continue;
    const header = show(`${dir}SKILL.md`).split(/^---\r?$/m)[1];
    const name = /^name: (\S+)$/m.exec(header)?.[1];
    const description = /^description: (.+)$/m.exec(header)?.[1];
    ok(name + '/' === dir && description && !Object.hasOwn(catalog, name), `Invalid discovery entry: ${dir}`);
    catalog[name] = description;
  }
  ok(Object.keys(catalog).length && ids.length && new Set(ids).size === ids.length, 'Empty catalog or invalid case set');
  const menu = Object.entries(catalog).map(([name, description]) => `${name}: ${description}`).join('\n');
  const prompts = {}, answers = {};
  for (const id of ids) {
    ok(cases.has(id), `Unknown case: ${id}`);
    prompts[id] = `Which listed skill owns the first decision for this request? Respond only with its name or none.\n${menu}\n\n${cases.get(id).request}`;
    answers[id] = null;
  }
  return { commit, profile: '', prompts, answers, offered: Object.keys(catalog) };
}

function score(path) {
  const record = JSON.parse(read(path));
  const { commit, profile, prompts, answers } = record;
  ok(typeof profile === 'string' && profile.trim(), 'Missing profile');
  ok(typeof commit === 'string' && /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/.test(commit), 'Expected full commit ID');
  ok(answers && typeof answers === 'object' && !Array.isArray(answers), 'Invalid answers');
  const ids = Object.keys(prompts);
  const expected = cards(commit, ids);
  deepStrictEqual(record.offered, expected.offered, 'Stale or modified catalog');
  deepStrictEqual(prompts, expected.prompts, 'Stale or modified prompts');
  deepStrictEqual(Object.keys(answers), ids, 'Incomplete or extra answers');
  const results = ids.map(id => {
    const answer = answers[id];
    ok(typeof answer === 'string' && answer.trim(), `Missing response for ${id}`);
    const { owner } = cases.get(id);
    const status = !expected.offered.includes(owner) ? 'not offered' : answer.trim() === owner ? 'hit' : 'miss';
    return { id, owner, answer, status };
  });
  return { profile, ids, results };
}

try {
  const [mode, ...args] = process.argv.slice(2);
  if (mode === 'cards' && args.length) {
    console.log(JSON.stringify(cards(args[0], args.length > 1 ? args.slice(1) : [...cases.keys()]), null, 2));
  } else if (mode === 'compare' && args.length === 2) {
    const [before, after] = args.map(score);
    deepStrictEqual([before.profile, before.ids], [after.profile, after.ids], 'Profiles or cases differ');
    const rows = after.results.map(({ id, owner, answer, status }, i) => ({
      id, owner, before: before.results[i].answer, baseline: before.results[i].status, after: answer, candidate: status,
    }));
    console.log(JSON.stringify(rows, null, 2));
    if (rows.some(row => row.candidate !== 'hit')) process.exitCode = 1;
  } else throw Error('Expected cards REF [ID ...] or compare BEFORE.json AFTER.json');
} catch (error) {
  console.error(error.message);
  process.exitCode = 2;
}
