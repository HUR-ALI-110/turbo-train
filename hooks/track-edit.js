#!/usr/bin/env node
'use strict';
// Claude Code PostToolUse hook for file edits: notes which project files
// the AI changed in this session, so the stop check judges only the AI's
// own edits. Prints nothing. Never fails a session.
const fs = require('node:fs');
const path = require('node:path');
const { findRoot, recordHash } = require('../lib/state');
const session = require('../lib/session');

const MAX_FILES = 50;
const toPosix = (p) => p.split(path.sep).join('/');
// The record of work: the log and the task files.
const isRecord = (rel) => { const r = rel.toLowerCase(); return r === '.turbo-train/log.md' || r.startsWith('.turbo-train/tasks/'); };
const isOwnFolder = (rel) => { const r = rel.toLowerCase(); return r === '.turbo-train' || r.startsWith('.turbo-train/'); };

function track(input) {
  try {
    if (!input || typeof input.cwd !== 'string' || !input.session_id) return;
    const ti = input.tool_input || {};
    const target = ti.file_path || ti.notebook_path;
    if (typeof target !== 'string' || !target) return;
    const root = findRoot(input.cwd);
    if (!root) return;
    const rel = toPosix(path.relative(root, path.resolve(input.cwd, target)));
    if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) return; // outside the project
    const rec = session.load(input.session_id);
    if (isRecord(rel)) rec.record = true;
    else if (isOwnFolder(rel)) return; // neither code nor record
    else {
      if (!rec.since) { rec.since = Date.now(); rec.recordWas = recordHash(root); }
      rec.nagged = false; // new work: an ignored nag is due again
      if (!rec.outside.includes(rel) && rec.outside.length < MAX_FILES) rec.outside.push(rel);
    }
    session.save(input.session_id, rec);
  } catch { /* stay silent */ }
}

if (require.main === module) {
  try { track(JSON.parse(fs.readFileSync(0, 'utf8'))); } catch { /* stay silent */ }
  process.exit(0);
}

module.exports = { track, isRecord };
