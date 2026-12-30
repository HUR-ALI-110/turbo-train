#!/usr/bin/env node
'use strict';
// Stress run: generates over a thousand hostile inputs for the scripts and
// checks rules that must always hold. Deterministic (seeded), no AI calls.
//
//   node stress/fuzz.js [--seed 1]
// Exits 1 if any rule was broken, and prints the failures grouped by kind.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { slug, personId, readState, daysSince, findRoot } = require('../lib/state');
const { buildContext } = require('../hooks/session-start');
const { check } = require('../hooks/stop-check');
const { track } = require('../hooks/track-edit');
const { install, START, END } = require('../install');
const { teammates, problems } = require('../lib/team');

let seed = Number((process.argv[process.argv.indexOf('--seed') + 1]) || 1) || 1;
function rnd() { // mulberry32
  seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const int = (n) => Math.floor(rnd() * n);
const pick = (a) => a[int(a.length)];
const NASTY = ['', ' ', '..', '../..', '/', '\\', 'C:\\x', '~', '.', '-', '--help', '\0', '\n', '\r\n', '\t',
  '😀', 'ß', '日本語', 'ا', 'CON', 'nul', 'a/b', 'a\\b', '$(rm -rf x)', '`id`', '; ls', '"', "'", '*', '?', '|',
  '<!-- turbo-train:start -->', '<!-- turbo-train:end -->', '%s', '${HOME}', 'x'.repeat(300), 'Sam K', 'R-12'];
function str() {
  let s = '';
  for (let i = int(5); i >= 0; i--) s += rnd() < 0.6 ? pick(NASTY) : String.fromCodePoint(32 + int(2000));
  return s;
}
const tmpBase = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'turbo-train-fuzz-')));
let n = 0;
const tmp = () => { const d = path.join(tmpBase, String(n++)); fs.mkdirSync(d); return d; };
const write = (root, rel, text) => {
  const p = path.join(root, rel); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, text);
};

const counts = {};
const fails = {};
function rule(group, name, fn, detail) {
  counts[group] = (counts[group] || 0) + 1;
  let ok = false, err = '';
  try { ok = fn() === true; } catch (e) { err = ' threw ' + String(e.message).slice(0, 80); }
  if (!ok) {
    const k = `${group}: ${name}${err}`;
    (fails[k] = fails[k] || []).push(JSON.stringify(detail === undefined ? null : detail).slice(0, 160));
  }
}

// A. Names -------------------------------------------------------------
for (let i = 0; i < 300; i++) {
  const s = str();
  rule('names', 'slug is a safe, short file name', () => {
    const r = slug(s);
    return /^[\p{L}\p{N}-]+$/u.test(r) && r.length > 0 && r.length <= 64 && !r.startsWith('-');
  }, s);
}
for (let i = 0; i < 60; i++) {
  const s = str();
  rule('names', 'personId never escapes the state folder', () => {
    const root = tmp(); fs.mkdirSync(path.join(root, '.turbo-train'));
    try { fs.writeFileSync(path.join(root, '.turbo-train', '.me'), s); } catch { return true; }
    const id = personId(root, {});
    const p = path.resolve(root, '.turbo-train', 'state', id + '.md');
    return path.dirname(p) === path.join(root, '.turbo-train', 'state');
  }, s);
}

// B. State files -------------------------------------------------------
const DATES = ['2026-12-20', '2026-13-45', '0000-00-00', '9999-12-31', '2027-06-01', '2026-2-3', '', 'today',
  '2026-12-20T00:00', ' 2026-12-20 ', '２０２６-12-20', '-1', '1e9'];
for (let i = 0; i < 150; i++) {
  const d = rnd() < 0.7 ? pick(DATES) : str();
  rule('state', 'daysSince is null or a whole number >= 0', () => {
    const r = daysSince(d, new Date('2026-12-28T10:00:00Z'));
    return r === null || (Number.isInteger(r) && r >= 0);
  }, d);
}
for (let i = 0; i < 200; i++) {
  const eol = pick(['\n', '\r\n']);
  const lines = [];
  for (let j = int(8); j >= 0; j--) {
    lines.push(pick(['Current: ', 'Status: ', 'Next: ', 'Last worked: ', '## Paused', 'current:', '', '# x']) +
      (rnd() < 0.5 ? pick(DATES) : str()));
  }
  let body = lines.join(eol);
  if (i % 25 === 0) body = body + 'x'.repeat(2000000);       // very large
  if (i % 25 === 1) body = '\uFEFF' + body;                   // byte order mark
  if (i % 25 === 2) body = Array(500).fill('- paused thing').join('\n'); // far over 30 lines
  rule('state', 'buildContext copes with any state file and stays small', () => {
    const root = tmp();
    write(root, '.turbo-train/state/sam-k.md', body);
    write(root, '.turbo-train/SCOPE.md', '# Scope\n');
    const s = readState(root, 'sam-k');
    const out = buildContext(root, { TURBO_TRAIN_PERSON: 'Sam K' }, new Date('2026-12-28T10:00:00Z'));
    return s !== null && out.includes('Turbo Train core rules') && /Days since last work: (unknown|\d+)/.test(out)
      && out.length < 12000;
  }, body.slice(0, 80));
}
// odd shapes on disk
for (let i = 0; i < 60; i++) {
  const shape = i % 6;
  rule('state', 'buildContext copes with odd folders: shape ' + shape, () => {
    const root = tmp();
    if (shape === 0) fs.writeFileSync(path.join(root, '.turbo-train'), 'a file, not a folder');
    if (shape === 1) fs.mkdirSync(path.join(root, '.turbo-train', 'state', 'sam-k.md'), { recursive: true });
    if (shape === 2) fs.mkdirSync(path.join(root, '.turbo-train', '.me'), { recursive: true });
    if (shape === 3) { write(root, '.turbo-train/state/sam-k.md', 'Current: x'); fs.chmodSync(path.join(root, '.turbo-train/state/sam-k.md'), 0); }
    if (shape === 4) fs.symlinkSync(path.join(root, 'nowhere'), path.join(root, '.turbo-train'));
    if (shape === 5) { fs.mkdirSync(path.join(root, '.turbo-train')); fs.symlinkSync('/etc/passwd', path.join(root, '.turbo-train', '.me')); }
    const out = buildContext(path.join(root, pick(['', 'missing/sub'])), rnd() < 0.5 ? { TURBO_TRAIN_PERSON: str() } : {}, new Date());
    return typeof out === 'string' && out.includes('Turbo Train core rules') && !out.includes('root:x:0');
  }, shape);
}

// C. Edit tracking and the stop check -----------------------------------
// Random runs of AI edits, hand edits, shell-written logs and stops, judged
// against a simple model of what should happen.
const CODE = ['src/app.js', 'a b.txt', 'ünï.md', '-dash.js', 'lib/.turbo-train/x.md', '.turbo-trainx/y.md', 'x.turbo-train',
  'deep/a/b/c/d.js', "q'uote.js", 'new\nline.js'];
const RECORD = ['.turbo-train/LOG.md', '.turbo-train/tasks/R-1 a.md', '.turbo-train/tasks/R-2.md'];
const NEITHER = ['.turbo-train/state/sam-k.md', '.turbo-train/SYSTEM.md', '.turbo-train/skill/parts/log.md', '.turbo-train/proof/a.png'];
for (let i = 0; i < 240; i++) {
  const detail = [];
  rule('stop', 'blocks exactly when the AI edited code and the record was not updated', () => {
    const root = tmp();
    for (const f of [...CODE, ...RECORD, ...NEITHER, '.turbo-train/SCOPE.md']) write(root, f, 'v1\n');
    const sid = 'fuzz-' + process.pid + '-' + i;
    const cwd = rnd() < 0.5 ? root : path.join(root, 'src');
    let code = false, record = false, nagged = false, clock = Date.now() + 10000;
    for (let k = 2 + int(8); k > 0; k--) {
      const op = pick(['ai-code', 'ai-code', 'ai-record', 'ai-neither', 'hand', 'shell-log', 'outside', 'stop', 'stop', 'stop-active']);
      detail.push(op);
      const abs = (f) => (rnd() < 0.5 ? path.join(root, f) : path.relative(cwd, path.join(root, f)));
      if (op === 'ai-code') { track({ cwd, session_id: sid, tool_input: { file_path: abs(pick(CODE)) } }); code = true; nagged = false; }
      if (op === 'ai-record') { track({ cwd, session_id: sid, tool_input: { file_path: abs(pick(RECORD)) } }); record = true; }
      if (op === 'ai-neither') track({ cwd, session_id: sid, tool_input: { file_path: abs(pick(NEITHER)) } });
      if (op === 'hand') write(root, pick(CODE), 'by hand ' + rnd());
      if (op === 'outside') track({ cwd, session_id: sid, tool_input: { file_path: path.join(tmpBase, 'elsewhere.js') } });
      if (op === 'shell-log') {
        if (rnd() < 0.3) { // a bare touch must never count
          const t = new Date(clock += 1000);
          fs.utimesSync(path.join(root, pick(RECORD)), t, t);
          detail.push('(touch only)');
        } else {
          fs.appendFileSync(path.join(root, pick(RECORD)), 'line ' + rnd() + '\n');
          if (code) record = true; // before any code edit it is just the baseline
        }
      }
      if (op === 'stop' || op === 'stop-active') {
        const pending = code && !record;
        const want = pending && !nagged && op === 'stop';
        const got = check({ cwd, session_id: sid, stop_hook_active: op === 'stop-active' }).block;
        if (got !== want) return false;
        if (!pending) { code = false; record = false; nagged = false; } // judged: start afresh
        else if (op === 'stop-active') nagged = true;                    // asked once, kept for later
      }
    }
    return true;
  }, detail);
}
for (let i = 0; i < 60; i++) {
  const input = pick([null, undefined, 1, 'x', [], {}, { cwd: 5 }, { cwd: '' }, { cwd: '/nonexistent/' + i },
    { cwd: str() }, { cwd: tmpBase, stop_hook_active: 'yes' }, { cwd: '/' }, { cwd: '\0' },
    { cwd: tmpBase, session_id: str() }, { cwd: tmpBase, session_id: '../../' + i, tool_input: { file_path: str() } },
    { cwd: tmpBase, session_id: 'j' + i, tool_input: 5 }, { cwd: tmpBase, session_id: 'k' + i, tool_input: { file_path: {} } }]);
  rule('stop', 'never throws and never blocks on junk input', () => { track(input); return check(input).block === false; }, input);
}

// D. Install -------------------------------------------------------------
const count = (s, sub) => s.split(sub).length - 1;
for (let i = 0; i < 260; i++) {
  const eol = pick(['\n', '\r\n']);
  const bits = [];
  for (let j = int(6); j >= 0; j--) {
    bits.push(pick(['# Title', 'Some rule.', '', '```', str(), START, END, START + eol + 'old' + eol + END,
      END + eol + START, 'x'.repeat(5000), 'The block starts with ' + START + ' here.', '  ' + END + '  ']));
  }
  let text = bits.join(eol) + pick(['', eol, eol + eol]);
  if (i % 20 === 0) text = '';
  if (i % 20 === 1) text = '\uFEFF' + text;
  const d = tmp();
  fs.writeFileSync(path.join(d, 'AGENTS.md'), text);
  const lines = text.split(/\r?\n/);
  const st = [], en = [];
  const alone = (l, mark) => l.replace(/^\uFEFF/, '').replace(/^[ \t]+|[ \t]+$/g, '') === mark;
  lines.forEach((l, k) => { if (alone(l, START)) st.push(k); if (alone(l, END)) en.push(k); });
  const balanced = st.length <= 1 && st.length === en.length && (st.length === 0 || en[0] > st[0]);
  let after1 = '', after2 = '', r2, err = null;
  try {
    install(d, {}); after1 = fs.readFileSync(path.join(d, 'AGENTS.md'), 'utf8');
    r2 = install(d, {}); after2 = fs.readFileSync(path.join(d, 'AGENTS.md'), 'utf8');
  } catch (e) { err = e.message; }
  const sample = text.slice(0, 100);
  rule('install', 'refuses exactly when the markers are unbalanced, and then writes nothing', () => {
    if (balanced) return err === null;
    return /markers/.test(err || '') && fs.readFileSync(path.join(d, 'AGENTS.md'), 'utf8') === text;
  }, sample);
  if (!balanced) continue;
  rule('install', 'second run changes nothing', () => r2.action === 'unchanged' && after1 === after2, sample);
  rule('install', 'ends with exactly one complete block', () => count(after1, 'Turbo Train core rules') === 1, sample);
  rule('install', 'every line outside the old block survives, in order', () => {
    const keep = st.length ? [...lines.slice(0, st[0]), ...lines.slice(en[0] + 1)] : lines;
    const out = after1.split(/\r?\n/);
    let at = 0;
    for (const l of keep) {
      if (l === '') continue;
      at = out.indexOf(l, at);
      if (at === -1) return false;
      at++;
    }
    return true;
  }, sample);
}
for (let i = 0; i < 40; i++) {
  const shape = i % 4;
  rule('install', 'odd targets give a clear error or work: shape ' + shape, () => {
    const d = tmp();
    if (shape === 0) fs.mkdirSync(path.join(d, 'AGENTS.md'));
    if (shape === 1) write(d, '.turbo-train/skill/parts/old.md', 'stale');
    if (shape === 2) write(d, '.turbo-train/LOG.md', 'mine');
    const file = shape === 3 ? pick(['../escape.md', '/etc/x', 'a/../../b.md', 'sub/dir/AGENTS.md', '.', '']) : undefined;
    try {
      install(d, { file });
      if (shape === 3) return !fs.existsSync(path.join(d, '..', 'escape.md')) && !fs.existsSync(path.join(d, '..', 'b.md'));
      if (shape === 2) return fs.readFileSync(path.join(d, '.turbo-train/LOG.md'), 'utf8') === 'mine';
      return shape !== 0;
    } catch (e) { return /is not a folder|is a folder, not a file|must be inside/.test(e.message); }
  }, shape);
}

// F. Team record ---------------------------------------------------------
// Random plans and state files, some broken on purpose. The check must never
// throw, and must catch a doubled ID and a doubled owner whenever one exists.
for (let i = 0; i < 220; i++) {
  const detail = {};
  rule('team', 'finds doubled IDs and doubled owners, and survives junk', () => {
    const root = tmp();
    const ids = [];
    for (let k = 3 + int(5); k > 0; k--) ids.push('R-' + (1 + int(9)));
    const statuses = ['planned', 'in progress', 'paused'];
    let scope = '# Scope\n\n| ID | Requirement | Status |\n|---|---|---|\n';
    ids.forEach((id) => { scope += `| ${id} | ${str().replace(/[|\n\r]/g, ' ')} | ${pick(statuses)} |\n`; });
    if (i % 9 === 0) scope += str() + '\n| broken row\n||||\n';
    write(root, '.turbo-train/SCOPE.md', scope);
    const people = ['a', 'b', 'c'].slice(0, 1 + int(3));
    const on = {};
    people.forEach((p) => {
      const id = pick(ids);
      const open = rnd() < 0.7;
      if (open) (on[id] = on[id] || []).push(p);
      write(root, `.turbo-train/state/${p}.md`, `Current: ${id} thing\nStatus: ${open ? 'open' : 'none'}\nNext: x\nLast worked: 2026-12-20\n`);
    });
    if (i % 11 === 0) write(root, '.turbo-train/state/junk.md', str());
    const dupId = ids.some((id, k) => ids.indexOf(id) !== k);
    const dupOwner = Object.keys(on).some((id) => on[id].length > 1);
    detail.ids = ids; detail.on = on;
    const found = problems(root);
    const mates = teammates(root, 'a');
    if (!Array.isArray(found) || !Array.isArray(mates)) return false;
    if (found.some((f) => typeof f !== 'string')) return false;
    return found.some((f) => /more than once/.test(f)) === dupId && found.some((f) => /at once/.test(f)) === dupOwner;
  }, detail);
}

// E. Hooks as real programs ----------------------------------------------
const STDIN = ['', 'null', '[]', '{', '{"cwd":5}', '{"cwd":"/nonexistent"}', '\0\0', 'x'.repeat(200000),
  '{"cwd":"' + tmpBase.replace(/\\/g, '\\\\') + '"}', '{"stop_hook_active":true}'];
for (const script of ['session-start.js', 'stop-check.js', 'track-edit.js']) {
  for (let i = 0; i < 30; i++) {
    const input = STDIN[i % STDIN.length];
    rule('cli', script + ' exits 0 and prints sane output', () => {
      const r = spawnSync('node', [path.join(__dirname, '..', 'hooks', script)],
        { input, cwd: pick([tmpBase, '/']), env: { ...process.env, TURBO_TRAIN_PERSON: str().replace(/\0/g, '') } });
      const out = r.stdout.toString();
      if (r.status !== 0 || r.stderr.length) return false;
      if (script === 'track-edit.js') return out === '';
      if (script === 'stop-check.js') return out === '' || JSON.parse(out).decision === 'block';
      return out.includes('Turbo Train core rules');
    }, input.slice(0, 60));
  }
}

// Report -----------------------------------------------------------------
fs.rmSync(tmpBase, { recursive: true, force: true });
try { // remove the session records this run created
  const sdir = require('../lib/session').dir();
  for (const f of fs.readdirSync(sdir)) if (/^(fuzz|test|j\d|k\d|_)/.test(f)) fs.rmSync(path.join(sdir, f), { force: true });
} catch { /* nothing to clean */ }
const total = Object.values(counts).reduce((a, b) => a + b, 0);
console.log(`cases: ${total}  (${Object.entries(counts).map(([k, v]) => k + ' ' + v).join(', ')})`);
const kinds = Object.keys(fails);
if (!kinds.length) { console.log('all rules held'); process.exit(0); }
console.log(`rules broken: ${kinds.length} kinds, ${Object.values(fails).reduce((a, b) => a + b.length, 0)} cases`);
for (const k of kinds) console.log(`- ${k}  x${fails[k].length}  e.g. ${fails[k][0]}`);
process.exit(1);
