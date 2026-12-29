#!/usr/bin/env node
'use strict';
// Claude Code Stop hook: if the AI edited project files in this session but
// not the log or a task file, send it back to record the work and show
// proof. It checks that the record was updated, not that the proof is true.
// Never fails a session: on any error it lets the stop through.
const fs = require('node:fs');
const path = require('node:path');
const { findRoot, recordHash } = require('../lib/state');
const session = require('../lib/session');

const SHOW = 5;

// One add-only line in the log, in the log's own format.
function noteUnrecorded(root, files) {
  try {
    const log = path.join(root, '.turbo-train', 'LOG.md');
    const old = fs.existsSync(log) ? fs.readFileSync(log, 'utf8') : '';
    const d = new Date();
    const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const names = files.slice(0, 10).map((f) => f.replace(/[|\r\n]/g, ' ')).join(', ') + (files.length > 10 ? ', ...' : '');
    const eol = old.includes('\r\n') ? '\r\n' : '\n';
    fs.appendFileSync(log, (old && !/\n$/.test(old) ? eol : '') +
      `${date} | Turbo Train (hook) | - | changed without a record: ${names}${eol}`);
  } catch { /* best effort */ }
}

function check(input) {
  try {
    if (!input || typeof input.cwd !== 'string' || !input.cwd || !input.session_id) return { block: false };
    const sid = input.session_id;
    const root = findRoot(input.cwd);
    if (!root || !fs.existsSync(path.join(root, '.turbo-train', 'SCOPE.md'))) return { block: false };
    const rec = session.load(sid);
    if (!rec.outside.length) {
      session.clear(sid); // a log edit from an earlier turn must not excuse a later one
      return { block: false };
    }
    // The record counts whether it was edited with a tool or by another route
    // (a shell command), which shows as changed content.
    if (rec.record || recordHash(root) !== rec.recordWas) {
      session.clear(sid); // judged: the next change starts afresh
      return { block: false };
    }
    if (rec.nagged) return { block: false }; // already asked once about these edits
    if (input.stop_hook_active === true) {
      // The AI was sent back and stopped again without recording. Do not
      // loop; keep the files so the next code edit brings them up again.
      // The change is still written down, by this hook, so it is not lost.
      noteUnrecorded(root, rec.outside);
      rec.nagged = true;
      rec.recordWas = recordHash(root); // the hook's own line is not the AI recording its work
      session.save(sid, rec);
      return { block: false };
    }
    const shown = rec.outside.slice(0, SHOW).join(', ') + (rec.outside.length > SHOW ? ', ...' : '');
    return {
      block: true,
      reason: `You changed ${shown} but not the record. Update the task file and .turbo-train/LOG.md, ` +
        'show proof or write "Not verified:", then finish.',
    };
  } catch {
    return { block: false };
  }
}

if (require.main === module) {
  try {
    const res = check(JSON.parse(fs.readFileSync(0, 'utf8')));
    if (res.block) process.stdout.write(JSON.stringify({ decision: 'block', reason: res.reason }) + '\n');
  } catch { /* stay silent */ }
  process.exit(0);
}

module.exports = { check };
