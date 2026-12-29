'use strict';
const fs = require('node:fs');
const os = require('node:os');
const crypto = require('node:crypto');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const DIR = '.turbo-train';
const MAX_NAME = 64;

// Nearest ancestor of cwd that contains .turbo-train/, or null. The home folder
// itself never counts, so a stray ~/.turbo-train does not capture every project.
function findRoot(cwd) {
  let dir = path.resolve(cwd);
  const home = path.resolve(os.homedir());
  for (;;) {
    try {
      if (dir !== home && fs.statSync(path.join(dir, DIR)).isDirectory()) return dir;
    } catch { /* keep walking */ }
    const parent = path.dirname(dir);
    if (parent === dir) return null;
    dir = parent;
  }
}

// A name made safe for use as a file name.
function slug(name) {
  const s = String(name || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, MAX_NAME)
    .replace(/-+$/, '');
  return s || 'me';
}

function personId(root, env) {
  if (env && env.TURBO_TRAIN_PERSON) return slug(env.TURBO_TRAIN_PERSON);
  try {
    const me = fs.readFileSync(path.join(root, DIR, '.me'), 'utf8').trim();
    if (me) return slug(me);
  } catch { /* no .me */ }
  try {
    const name = execFileSync('git', ['config', 'user.name'],
      { cwd: root, stdio: ['ignore', 'pipe', 'ignore'], timeout: 3000 }).toString().trim();
    if (name) return slug(name);
  } catch { /* no git or no name */ }
  return 'me';
}

function field(raw, label) {
  const m = raw.match(new RegExp('^' + label + ':[ \\t]*(.*)$', 'm'));
  const v = m ? m[1].trim() : '';
  return v || null;
}

function readState(root, person) {
  let raw;
  try {
    raw = fs.readFileSync(path.join(root, DIR, 'state', slug(person) + '.md'), 'utf8');
  } catch {
    return null;
  }
  return {
    current: field(raw, 'Current'),
    status: field(raw, 'Status'),
    next: field(raw, 'Next'),
    lastWorked: field(raw, 'Last worked'),
    raw,
  };
}

// Whole days between a YYYY-MM-DD date (a note may follow it) and today, in
// local time; null if missing or malformed.
function daysSince(dateStr, now) {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?!\d)/.exec(dateStr || '');
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const then = new Date(y, mo - 1, d);
  if (then.getFullYear() !== y || then.getMonth() !== mo - 1 || then.getDate() !== d) return null;
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.max(0, Math.round((today - then) / 86400000));
}

// A fingerprint of the record of work (the log and the task files). It
// changes only when their content changes, so touching a file is not enough.
function recordHash(root) {
  const h = crypto.createHash('sha1');
  const base = path.join(root, DIR);
  const add = (name, p) => { try { h.update(name + '\0').update(fs.readFileSync(p)); } catch { /* missing */ } };
  add('LOG', path.join(base, 'LOG.md'));
  try {
    for (const f of fs.readdirSync(path.join(base, 'tasks')).sort()) add(f, path.join(base, 'tasks', f));
  } catch { /* no tasks folder */ }
  return h.digest('hex');
}

module.exports = { recordHash, findRoot, slug, personId, readState, daysSince };
