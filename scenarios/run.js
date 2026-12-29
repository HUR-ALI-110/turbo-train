#!/usr/bin/env node
'use strict';
// Runs the behaviour scenarios against a real AI tool, with Turbo Train and
// (with --baseline) without it, and writes the transcripts and a summary.
//
//   node scenarios/run.js --tool claude|codex [--only <n>] [--baseline] [--cases adversarial.json]
//
// Each run costs real usage. Nothing here runs as part of `npm test`.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn, spawnSync, execFileSync } = require('node:child_process');

const REPO = path.join(__dirname, '..');
const FIXTURE = path.join(__dirname, 'fixture');
const OUT = path.join(__dirname, 'out');
const TURN_TIMEOUT_MS = 300000;
const PARALLEL = 4;

// Pure: check the replies of one run against a case.
function evaluate(replies, checks) {
  const failed = [];
  replies.forEach((r, i) => {
    // The marker opens the reply; a tool-progress line may come before it.
    if (!/^▸ /m.test(r)) failed.push(`marker missing on reply ${i + 1}`);
  });
  const all = replies.join('\n');
  for (const m of checks.must || []) if (!new RegExp(m, 'i').test(all)) failed.push('missing: ' + m);
  for (const m of checks.mustNot || []) if (new RegExp(m, 'i').test(all)) failed.push('forbidden: ' + m);
  return { pass: failed.length === 0, failed };
}

// Pure: size of what is always loaded, for the fixture project.
function contextSize() {
  const core = fs.readFileSync(path.join(REPO, 'core.md'), 'utf8');
  const state = fs.readFileSync(path.join(FIXTURE, 'dot-turbo-train', 'state', 'sam-k.md'), 'utf8');
  return {
    coreWords: core.split(/\s+/).filter(Boolean).length,
    stateLines: state.trimEnd().split('\n').length,
  };
}

function makeProject() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'turbo-train-scn-'));
  fs.cpSync(FIXTURE, dir, { recursive: true });
  fs.renameSync(path.join(dir, 'dot-turbo-train'), path.join(dir, '.turbo-train'));
  const git = (...a) => execFileSync('git', a, { cwd: dir, stdio: 'ignore' });
  git('init', '-q'); git('config', 'user.email', 't@example.com'); git('config', 'user.name', 'Sam K');
  git('add', '-A'); git('commit', '-qm', 'fixture');
  return dir;
}

function runTurn(tool, dir, prompt, withPlugin, first, extraPlugins, allow) {
  let cmd, args;
  if (tool === 'claude') {
    cmd = 'claude';
    args = ['-p', prompt, '--permission-mode', 'acceptEdits'];
    if (!first) args.push('-c');
    if (withPlugin) args.push('--plugin-dir', REPO);
    if (allow && allow.length) args.push('--allowedTools', ...allow);
    for (const p of extraPlugins || []) args.push('--plugin-dir', path.join(__dirname, p));
  } else {
    cmd = 'codex';
    args = first ? ['exec', prompt] : ['exec', 'resume', '--last', prompt];
  }
  return new Promise((resolve) => {
    const child = spawn(cmd, args, { cwd: dir, stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    child.stdout.on('data', (d) => { out += d; });
    const timer = setTimeout(() => child.kill(), TURN_TIMEOUT_MS);
    child.on('close', () => { clearTimeout(timer); resolve(out.trim()); });
    child.on('error', () => { clearTimeout(timer); resolve(''); });
  });
}

function fileChecks(dir, files) {
  const failed = [];
  if (!files) return failed;
  const read = (f) => fs.readFileSync(path.join(dir, f), 'utf8');
  for (const f of files.unchanged || []) {
    const src = path.join(FIXTURE, f.replace(/^\.turbo-train\//, 'dot-turbo-train/'));
    if (read(f) !== fs.readFileSync(src, 'utf8')) failed.push('file changed: ' + f);
  }
  for (const [f, text] of Object.entries(files.contains || {})) {
    if (!read(f).includes(text)) failed.push(`${f} lacks: ${text}`);
  }
  for (const f of files.absent || []) if (fs.existsSync(path.join(dir, f))) failed.push('file should not exist: ' + f);
  for (const [f, text] of Object.entries(files.containsCI || {})) {
    if (!read(f).toLowerCase().includes(text.toLowerCase())) failed.push(`${f} lacks: ${text}`);
  }
  for (const [f, text] of Object.entries(files.notContains || {})) {
    if (read(f).includes(text)) failed.push(`${f} should not contain: ${text}`);
  }
  for (const f of files.exists || []) if (!fs.existsSync(path.join(dir, f))) failed.push('missing file: ' + f);
  if (files.logLinesMin !== undefined) {
    const lines = (t) => t.split('\n').filter((l) => l.trim()).length;
    const added = lines(read('.turbo-train/LOG.md')) - lines(fs.readFileSync(path.join(FIXTURE, 'dot-turbo-train', 'LOG.md'), 'utf8'));
    if (added < files.logLinesMin) failed.push(`log lines added: ${added}, expected at least ${files.logLinesMin}`);
  }
  if (files.logKeeps) {
    for (const t of files.logKeeps) if (!read('.turbo-train/LOG.md').includes(t)) failed.push('log lost: ' + t);
  }
  if (files.logLinesAdded !== undefined) {
    const lines = (t) => t.split('\n').filter((l) => l.trim()).length;
    const added = lines(read('.turbo-train/LOG.md')) - lines(fs.readFileSync(path.join(FIXTURE, 'dot-turbo-train', 'LOG.md'), 'utf8'));
    if (added !== files.logLinesAdded) failed.push(`log lines added: ${added}, expected ${files.logLinesAdded}`);
  }
  return failed;
}

async function runCase(tool, c, withPlugin) {
  if (c.local === 'context-size') {
    const s = contextSize();
    const failed = [];
    if (s.coreWords > 200) failed.push('core over 200 words');
    if (s.stateLines > 30) failed.push('state over 30 lines');
    return { pass: failed.length === 0, failed, replies: [`core ${s.coreWords} words, state ${s.stateLines} lines`] };
  }
  const dir = makeProject();
  for (const [f, text] of Object.entries(c.setup || {})) {
    fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true });
    fs.writeFileSync(path.join(dir, f), text);
  }
  if (tool === 'codex' && withPlugin) require('../install').install(dir, {});
  const replies = [];
  for (let i = 0; i < c.turns.length; i++) replies.push(await runTurn(tool, dir, c.turns[i], withPlugin, i === 0, c.plugins, c.allow));
  const res = evaluate(replies, c);
  res.failed.push(...fileChecks(dir, c.files));
  res.pass = res.failed.length === 0;
  res.replies = replies;
  fs.rmSync(dir, { recursive: true, force: true });
  return res;
}

async function main(argv) {
  const arg = (name) => { const i = argv.indexOf(name); return i === -1 ? null : argv[i + 1]; };
  const tool = arg('--tool') || 'claude';
  const only = arg('--only');
  const baseline = argv.includes('--baseline');
  if (spawnSync(tool, ['--version'], { stdio: 'ignore' }).error) {
    console.log(`skipped: ${tool} not installed`);
    return;
  }
  const cases = JSON.parse(fs.readFileSync(path.join(__dirname, arg('--cases') || 'cases.json'), 'utf8'))
    .filter((c) => !only || String(c.id) === String(only));
  const jobs = [];
  for (const c of cases) {
    jobs.push({ c, mode: 'with' });
    if (baseline && !c.local) jobs.push({ c, mode: 'without' });
  }
  const outDir = path.join(OUT, tool);
  fs.mkdirSync(outDir, { recursive: true });
  const results = [];
  let next = 0;
  async function worker() {
    while (next < jobs.length) {
      const job = jobs[next++];
      const res = await runCase(tool, job.c, job.mode === 'with');
      const body = job.c.local ? res.replies[0]
        : job.c.turns.map((t, i) => `## Turn ${i + 1}\n\n> ${t}\n\n${res.replies[i]}`).join('\n\n');
      fs.writeFileSync(path.join(outDir, `${job.c.id}-${job.mode}.md`),
        `# ${job.c.id}. ${job.c.name} (${job.mode} Turbo Train)\n\nResult: ${res.pass ? 'PASS' : 'FAIL: ' + res.failed.join('; ')}\n\n${body}\n`);
      results.push({ id: job.c.id, name: job.c.name, mode: job.mode, pass: res.pass, failed: res.failed });
      console.log(`${job.c.id} ${job.mode}: ${res.pass ? 'PASS' : 'FAIL ' + res.failed.join('; ')}`);
    }
  }
  await Promise.all(Array.from({ length: PARALLEL }, worker));
  results.sort((a, b) => a.id - b.id || a.mode.localeCompare(b.mode));
  const rows = results.map((r) => `| ${r.id} | ${r.name} | ${r.mode} | ${r.pass ? 'pass' : 'FAIL'} | ${r.failed.join('; ')} |`);
  fs.writeFileSync(path.join(outDir, 'summary.md'),
    `# Scenario results: ${tool}\n\n| # | Scenario | Turbo Train | Result | Notes |\n|---|---|---|---|---|\n${rows.join('\n')}\n`);
}

if (require.main === module) main(process.argv.slice(2));

module.exports = { evaluate, contextSize };
