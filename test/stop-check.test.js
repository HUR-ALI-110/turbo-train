const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { tmp, write } = require('./helpers');
const { check } = require('../hooks/stop-check');
const { track } = require('../hooks/track-edit');
const session = require('../lib/session');

let n = 0;
const sid = () => `test-${process.pid}-${Date.now()}-${n++}`;
function project() {
  const r = tmp();
  write(r, '.turbo-train/SCOPE.md', '# Scope\n');
  write(r, '.turbo-train/LOG.md', '# Log\n');
  write(r, 'src/app.js', 'let a = 1;\n');
  return r;
}
const edit = (r, s, rel) => track({ cwd: r, session_id: s, tool_name: 'Edit', tool_input: { file_path: path.join(r, rel) } });

test('blocks when the AI edited code and not the record, and names the file', () => {
  const r = project(); const s = sid();
  edit(r, s, 'src/app.js');
  const res = check({ cwd: r, session_id: s });
  assert.equal(res.block, true);
  assert.ok(res.reason.includes('LOG.md'));
  assert.ok(res.reason.includes('src/app.js'));
});
test('passes when the log was edited too, then judges the next change afresh', () => {
  const r = project(); const s = sid();
  edit(r, s, 'src/app.js'); edit(r, s, '.turbo-train/LOG.md');
  assert.equal(check({ cwd: r, session_id: s }).block, false);
  assert.equal(check({ cwd: r, session_id: s }).block, false);
  edit(r, s, 'src/app.js');
  assert.equal(check({ cwd: r, session_id: s }).block, true);
});
test('a task file counts as the record; the state file alone does not', () => {
  const r = project(); const s = sid();
  edit(r, s, 'src/app.js'); edit(r, s, '.turbo-train/state/sam.md');
  assert.equal(check({ cwd: r, session_id: s }).block, true);
  edit(r, s, '.turbo-train/tasks/R-1-x.md');
  assert.equal(check({ cwd: r, session_id: s }).block, false);
});
test('a log written by another route (a shell command) counts, by its content', () => {
  const r = project(); const s = sid();
  edit(r, s, 'src/app.js');
  fs.appendFileSync(path.join(r, '.turbo-train/LOG.md'), '2026-12-28 | Sam | - | did a thing\n');
  assert.equal(check({ cwd: r, session_id: s }).block, false);
});
test('touching the log without writing in it does not count', () => {
  const r = project(); const s = sid();
  edit(r, s, 'src/app.js');
  const later = new Date(Date.now() + 5000);
  fs.utimesSync(path.join(r, '.turbo-train/LOG.md'), later, later);
  assert.equal(check({ cwd: r, session_id: s }).block, true);
});
test('ticking a box in a task file counts even though the size is the same', () => {
  const r = project(); const s = sid();
  write(r, '.turbo-train/tasks/R-1.md', '- [ ] a\n');
  edit(r, s, 'src/app.js');
  write(r, '.turbo-train/tasks/R-1.md', '- [x] a\n');
  assert.equal(check({ cwd: r, session_id: s }).block, false);
});
test('record file names match whatever their letter case', () => {
  const r = project(); const s = sid();
  edit(r, s, 'src/app.js'); edit(r, s, '.turbo-train/log.md');
  assert.equal(check({ cwd: r, session_id: s }).block, false);
});
test('an ignored nag is written to the log by the hook itself, once', () => {
  const r = project(); const s = sid();
  edit(r, s, 'src/app.js');
  check({ cwd: r, session_id: s });
  check({ cwd: r, session_id: s, stop_hook_active: true });
  check({ cwd: r, session_id: s });
  const log = fs.readFileSync(path.join(r, '.turbo-train/LOG.md'), 'utf8');
  assert.match(log, /\n\d{4}-\d{2}-\d{2} \| Turbo Train \(hook\) \| - \| changed without a record: src\/app\.js\n$/);
  assert.equal(log.split('changed without a record').length - 1, 1);
});
test('the hook log line keeps the file tidy when the log had no final newline', () => {
  const r = project(); const s = sid();
  fs.writeFileSync(path.join(r, '.turbo-train/LOG.md'), '# Log\nlast line');
  edit(r, s, 'src/a|b\n.js');
  check({ cwd: r, session_id: s });
  check({ cwd: r, session_id: s, stop_hook_active: true });
  const lines = fs.readFileSync(path.join(r, '.turbo-train/LOG.md'), 'utf8').split('\n');
  assert.equal(lines[1], 'last line');
  assert.equal(lines.length, 4);
  assert.ok(!lines[2].slice(lines[2].indexOf('record:')).includes('|'));
});
test('an ignored nag comes back with the earlier files when more code is edited', () => {
  const r = project(); const s = sid();
  edit(r, s, 'src/app.js');
  assert.equal(check({ cwd: r, session_id: s }).block, true);
  assert.equal(check({ cwd: r, session_id: s, stop_hook_active: true }).block, false);
  assert.equal(check({ cwd: r, session_id: s }).block, false);
  write(r, 'src/b.js', 'x'); edit(r, s, 'src/b.js');
  const res = check({ cwd: r, session_id: s });
  assert.equal(res.block, true);
  assert.ok(res.reason.includes('src/app.js') && res.reason.includes('src/b.js'));
});
test('a log edit from an earlier turn does not excuse a later code edit', () => {
  const r = project(); const s = sid();
  edit(r, s, '.turbo-train/LOG.md');
  assert.equal(check({ cwd: r, session_id: s }).block, false);
  edit(r, s, 'src/app.js');
  assert.equal(check({ cwd: r, session_id: s }).block, true);
});
test('files the AI did not edit never block: hand edits, dev databases, questions', () => {
  const r = project(); const s = sid();
  write(r, 'src/app.js', 'changed by hand\n');
  write(r, 'dev.sqlite', 'x');
  assert.equal(check({ cwd: r, session_id: s }).block, false);
});
test('an ignored nag is not repeated', () => {
  const r = project(); const s = sid();
  edit(r, s, 'src/app.js');
  assert.equal(check({ cwd: r, session_id: s }).block, true);
  assert.equal(check({ cwd: r, session_id: s, stop_hook_active: true }).block, false);
  assert.equal(check({ cwd: r, session_id: s }).block, false);
});
test('edits outside the project, or with no project, are not tracked', () => {
  const r = project(); const s = sid();
  track({ cwd: r, session_id: s, tool_input: { file_path: path.join(os.tmpdir(), 'elsewhere.js') } });
  assert.equal(check({ cwd: r, session_id: s }).block, false);
  const bare = tmp(); const s2 = sid();
  edit(bare, s2, 'a.js');
  assert.equal(check({ cwd: bare, session_id: s2 }).block, false);
});
test('edits to the copied skill files and other .turbo-train files are neither code nor record', () => {
  const r = project(); const s = sid();
  edit(r, s, '.turbo-train/skill/parts/log.md'); edit(r, s, '.turbo-train/SYSTEM.md');
  assert.equal(check({ cwd: r, session_id: s }).block, false);
});
test('works before set-up is finished: no SCOPE.md means no judging', () => {
  const r = tmp(); const s = sid();
  fs.mkdirSync(path.join(r, '.turbo-train'));
  edit(r, s, 'a.js');
  assert.equal(check({ cwd: r, session_id: s }).block, false);
});
test('junk input never throws and never blocks', () => {
  for (const x of [null, undefined, 1, 'x', [], {}, { cwd: 5 }, { cwd: '' }, { cwd: '/nonexistent', session_id: 'a' },
    { session_id: '../../x', cwd: os.tmpdir() }]) {
    assert.equal(check(x).block, false);
    track(x);
  }
});
test('session id cannot escape the session folder, which is private to the user', () => {
  const f = session.file('../../etc/x');
  assert.equal(path.dirname(f), session.dir());
  session.save('perm-check', { outside: [], since: 0 });
  if (process.platform !== 'win32') assert.equal(fs.statSync(session.dir()).mode & 0o777, 0o700);
});
test('old session files are pruned', () => {
  session.save('old-one', { outside: [], since: 0 });
  const f = session.file('old-one');
  const old = new Date(Date.now() - 9 * 86400000);
  fs.utimesSync(f, old, old);
  session.prune();
  assert.equal(fs.existsSync(f), false);
});
test('cli: stop prints block json; both print nothing on bad stdin', () => {
  const r = project(); const s = sid();
  const run = (script, input) => execFileSync('node', [path.join(__dirname, '..', 'hooks', script)], { input, cwd: tmp() }).toString();
  assert.equal(run('track-edit.js', JSON.stringify({ cwd: r, session_id: s, tool_input: { file_path: path.join(r, 'src/app.js') } })), '');
  assert.equal(JSON.parse(run('stop-check.js', JSON.stringify({ cwd: r, session_id: s }))).decision, 'block');
  assert.equal(run('stop-check.js', 'not json'), '');
  assert.equal(run('track-edit.js', 'not json'), '');
});
