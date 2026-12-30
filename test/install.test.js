const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { tmp, write } = require('./helpers');
const { install } = require('../install');

const START = '<!-- turbo-train:start -->';
const END = '<!-- turbo-train:end -->';
const count = (s, sub) => s.split(sub).length - 1;
const agents = (d, f = 'AGENTS.md') => fs.readFileSync(path.join(d, f), 'utf8');

test('creates AGENTS.md when missing', () => {
  const d = tmp();
  const r = install(d, {});
  assert.equal(r.action, 'created');
  assert.ok(agents(d).includes(START) && agents(d).includes(END));
});
test('keeps existing content and appends', () => {
  const d = tmp();
  const original = '# My project\n\nRules I already have.\n';
  write(d, 'AGENTS.md', original);
  assert.equal(install(d, {}).action, 'updated');
  assert.ok(agents(d).startsWith(original));
});
test('second run changes nothing', () => {
  const d = tmp();
  install(d, {});
  const first = agents(d);
  assert.equal(install(d, {}).action, 'unchanged');
  assert.equal(agents(d), first);
  assert.equal(count(first, START), 1);
});
test('replaces an older block in place', () => {
  const d = tmp();
  write(d, 'AGENTS.md', `before\n\n${START}\nold rules\n${END}\n\nafter\n`);
  assert.equal(install(d, {}).action, 'updated');
  const t = agents(d);
  assert.ok(t.startsWith('before\n\n' + START));
  assert.ok(t.endsWith(END + '\n\nafter\n'));
  assert.ok(!t.includes('old rules'));
  assert.equal(count(t, START), 1);
});
test('copies parts and points the core at them', () => {
  const d = tmp();
  install(d, {});
  assert.ok(fs.existsSync(path.join(d, '.turbo-train/skill/parts/proof.md')));
  assert.ok(fs.existsSync(path.join(d, '.turbo-train/skill/parts/break-it.md')));
  assert.ok(fs.existsSync(path.join(d, '.turbo-train/skill/parts/team.md')));
  assert.ok(agents(d).includes('`.turbo-train/skill/parts/proof.md`'));
  assert.ok(!fs.readFileSync(path.join(d, '.turbo-train/skill/parts/proof.md'), 'utf8').startsWith('---'));
});
test('a mention of the marker in prose is left alone, with everything after it', () => {
  const d = tmp();
  const text = `# Notes\n\nThe block starts with ${START} in this file.\n\n## Deploy rules\n\nNever deploy on Friday.\n\n${START}\nold\n${END}\n`;
  write(d, 'AGENTS.md', text);
  install(d, {});
  const t = agents(d);
  assert.ok(t.includes(`The block starts with ${START} in this file.`));
  assert.ok(t.includes('Never deploy on Friday.'));
  assert.ok(!t.includes('\nold\n'));
});
test('unbalanced markers: refuses and leaves the file untouched', () => {
  for (const text of [`a\n${START}\nno end\n`, `a\n${END}\n${START}\n`, `${START}\n${START}\nx\n${END}\n`]) {
    const d = tmp();
    write(d, 'AGENTS.md', text);
    assert.throws(() => install(d, {}), /markers/);
    assert.equal(agents(d), text);
  }
});
test('mixed line endings: nothing outside the block changes, and a second run changes nothing', () => {
  const d = tmp();
  write(d, 'AGENTS.md', 'one\ntwo\r\nthree\n');
  install(d, {});
  const first = agents(d);
  assert.ok(first.startsWith('one\ntwo\r\nthree'));
  assert.equal(install(d, {}).action, 'unchanged');
});
test('keeps CRLF line endings', () => {
  const d = tmp();
  write(d, 'AGENTS.md', '# Mine\r\n\r\nText\r\n');
  install(d, {});
  assert.ok(!/[^\r]\n/.test(agents(d)));
});
test('--file writes to another file', () => {
  const d = tmp();
  assert.ok(install(d, { file: 'CLAUDE.md' }).file.endsWith('CLAUDE.md'));
  assert.ok(agents(d, 'CLAUDE.md').includes(START));
});
test('does not touch an existing .turbo-train project folder', () => {
  const d = tmp();
  write(d, '.turbo-train/LOG.md', 'mine\n');
  install(d, {});
  assert.equal(fs.readFileSync(path.join(d, '.turbo-train/LOG.md'), 'utf8'), 'mine\n');
});
test('missing target folder throws a clear error', () => {
  assert.throws(() => install(path.join(tmp(), 'nope'), {}), /not a folder/);
});
