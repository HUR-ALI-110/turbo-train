const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { tmp, write } = require('./helpers');
const { teammates, handedTo, problems } = require('../lib/team');

const state = (cur, status, date) => `# State\n\nCurrent: ${cur}\nStatus: ${status}\nNext: something\nLast worked: ${date}\n\n## Paused\n`;
const SCOPE = `# Scope

| ID | Requirement | Status | Asked by | Task file |
|---|---|---|---|---|
| R-12 | Checkout | in progress | Dana | tasks/R-12-checkout.md |
| R-3 | Search | in progress | Dana | tasks/R-3-search.md |
| R-13 | Emails | planned | Dana | |
| R-1 | Product list | done | Dana | |
`;
function team() {
  const r = tmp();
  write(r, '.turbo-train/SCOPE.md', SCOPE);
  write(r, '.turbo-train/state/sam-k.md', state('R-12 checkout', 'open', '2026-12-20'));
  write(r, '.turbo-train/state/ali-r.md', state('R-3 search', 'open', '2026-12-27'));
  write(r, '.turbo-train/state/zed.md', state('none', 'none', '2026-12-01'));
  return r;
}

test('teammates lists everyone else and what they have open', () => {
  const t = teammates(team(), 'sam-k');
  assert.deepEqual(t.map((x) => x.person), ['ali-r', 'zed']);
  assert.equal(t[0].current, 'R-3 search');
  assert.equal(t[0].lastWorked, '2026-12-27');
});
test('teammates is empty when working alone or with no folder', () => {
  const r = tmp();
  write(r, '.turbo-train/state/sam-k.md', state('R-1 x', 'open', '2026-12-20'));
  assert.deepEqual(teammates(r, 'sam-k'), []);
  assert.deepEqual(teammates(tmp(), 'sam-k'), []);
});
test('handedTo finds tasks handed to this person, by any spelling of their name', () => {
  const r = team();
  write(r, '.turbo-train/tasks/R-12-checkout.md', '# R-12 checkout\n\nHanded to: Ali R (from Sam K, pay button not wired)\n');
  write(r, '.turbo-train/tasks/R-3-search.md', '# R-3 search\n\nHanded to: someone else\n');
  assert.deepEqual(handedTo(r, 'ali-r').map((h) => h.task), ['R-12 checkout']);
  assert.deepEqual(handedTo(r, 'sam-k'), []);
});
test('problems: a healthy record has none', () => assert.deepEqual(problems(team()), []));
test('problems: two people on the same task', () => {
  const r = team();
  write(r, '.turbo-train/state/ali-r.md', state('R-12 checkout', 'open', '2026-12-27'));
  assert.ok(problems(r).some((p) => /R-12/.test(p) && /ali-r/.test(p) && /sam-k/.test(p)));
});
test('problems: the same ID used for two requirements', () => {
  const r = team();
  fs.appendFileSync(path.join(r, '.turbo-train/SCOPE.md'), '| R-13 | Wishlist | planned | Sam | |\n');
  assert.ok(problems(r).some((p) => /R-13/.test(p) && /twice|more than once/.test(p)));
});
test('problems: someone is on a task the plan does not have, or has marked done', () => {
  const r = team();
  write(r, '.turbo-train/state/ali-r.md', state('R-99 ghost', 'open', '2026-12-27'));
  write(r, '.turbo-train/state/zed.md', state('R-1 product list', 'open', '2026-12-27'));
  const p = problems(r);
  assert.ok(p.some((x) => /R-99/.test(x) && /not in/.test(x)));
  assert.ok(p.some((x) => /R-1\b/.test(x) && /done/.test(x)));
});
test('problems: leftover merge conflict markers', () => {
  const r = team();
  fs.appendFileSync(path.join(r, '.turbo-train/SCOPE.md'), '<<<<<<< HEAD\n| R-20 | A | planned | | |\n=======\n| R-20 | B | planned | | |\n>>>>>>> other\n');
  assert.ok(problems(r).some((p) => /conflict/.test(p) && /SCOPE\.md/.test(p)));
});
test('problems and teammates survive junk', () => {
  const r = tmp();
  write(r, '.turbo-train/SCOPE.md', '| R-1 |\n|||\n| R-1\n\u0000');
  fs.mkdirSync(path.join(r, '.turbo-train/state/dir.md'), { recursive: true });
  write(r, '.turbo-train/state/x.md', '\u0000\u0000');
  assert.ok(Array.isArray(problems(r)));
  assert.ok(Array.isArray(teammates(r, 'me')));
  assert.deepEqual(problems(tmp()), []);
});
test('check.js exits 0 when healthy and 1 with the problems listed', () => {
  const script = path.join(__dirname, '..', 'check.js');
  assert.match(execFileSync('node', [script, team()]).toString(), /in step/);
  const r = team();
  write(r, '.turbo-train/state/ali-r.md', state('R-12 checkout', 'open', '2026-12-27'));
  let out = '', code = 0;
  try { execFileSync('node', [script, r], { stdio: 'pipe' }); } catch (e) { code = e.status; out = e.stdout.toString(); }
  assert.equal(code, 1);
  assert.match(out, /R-12/);
});
