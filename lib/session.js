'use strict';
// Per-session record of which files the AI edited, kept outside the project
// in a folder only this user can read.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const MAX_AGE_MS = 7 * 86400000;

function dir() {
  if (process.env.CLAUDE_PLUGIN_DATA) return path.join(process.env.CLAUDE_PLUGIN_DATA, 'sessions');
  let user = 'user';
  try { user = os.userInfo().username; } catch { /* keep default */ }
  return path.join(os.tmpdir(), 'turbo-train-' + user.replace(/[^A-Za-z0-9_-]/g, '_'));
}
function file(sessionId) {
  const safe = String(sessionId).replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 100) || 'none';
  return path.join(dir(), safe + '.json');
}
function load(sessionId) {
  try {
    const r = JSON.parse(fs.readFileSync(file(sessionId), 'utf8'));
    if (r && Array.isArray(r.outside)) return r;
  } catch { /* none */ }
  return { outside: [], record: false, since: 0 };
}
function save(sessionId, rec) {
  try {
    fs.mkdirSync(dir(), { recursive: true, mode: 0o700 });
    fs.chmodSync(dir(), 0o700);
    fs.writeFileSync(file(sessionId), JSON.stringify(rec), { mode: 0o600 });
  } catch { /* best effort */ }
}
function clear(sessionId) {
  try { fs.rmSync(file(sessionId), { force: true }); } catch { /* best effort */ }
}
function prune() {
  try {
    for (const f of fs.readdirSync(dir())) {
      const p = path.join(dir(), f);
      if (Date.now() - fs.statSync(p).mtimeMs > MAX_AGE_MS) fs.rmSync(p, { force: true });
    }
  } catch { /* best effort */ }
}

module.exports = { dir, file, load, save, clear, prune };
