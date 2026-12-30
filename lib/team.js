'use strict';
// What a team needs to see: who is on what, what was handed over, and
// whether the shared record still agrees with itself. Read-only, and never
// throws: a broken file gives an empty answer, not a crash.
const fs = require('node:fs');
const path = require('node:path');
const { readState, slug } = require('./state');

const DIR = '.turbo-train';
const MAX_FILE = 400000; // skip anything absurdly large

function read(p) {
  try {
    if (fs.statSync(p).size > MAX_FILE) return '';
    return fs.readFileSync(p, 'utf8');
  } catch { return ''; }
}
function files(dir) {
  try { return fs.readdirSync(dir).filter((f) => f.endsWith('.md')).sort(); } catch { return []; }
}
// "R-12 checkout" -> "R-12"; anything without an ID -> null.
function taskId(text) {
  const m = /^\s*(R-\d+)\b/i.exec(text || '');
  return m ? m[1].toUpperCase() : null;
}

// Every state file, as { person, current, status, lastWorked }.
function everyone(root) {
  const dir = path.join(root, DIR, 'state');
  const out = [];
  for (const f of files(dir)) {
    const person = f.slice(0, -3);
    const s = readState(root, person);
    if (s) out.push({ person, current: s.current, status: s.status, lastWorked: s.lastWorked });
  }
  return out;
}

// Everyone except this person.
function teammates(root, me) {
  try { return everyone(root).filter((p) => p.person !== slug(me)); } catch { return []; }
}

// Tasks whose file says "Handed to: <this person>".
function handedTo(root, me) {
  const out = [];
  try {
    const dir = path.join(root, DIR, 'tasks');
    for (const f of files(dir)) {
      const text = read(path.join(dir, f));
      const m = /^Handed to:[ \t]*([^(\r\n]+)/im.exec(text);
      if (!m || slug(m[1]) !== slug(me)) continue;
      const title = /^#[ \t]*(.+)$/m.exec(text);
      out.push({ task: title ? title[1].trim() : f.slice(0, -3), file: f });
    }
  } catch { /* none */ }
  return out;
}

// The rows of the requirements table: { id, status }.
function scopeRows(root) {
  const rows = [];
  for (const line of read(path.join(root, DIR, 'SCOPE.md')).split(/\r?\n/)) {
    const cells = line.split('|').map((c) => c.trim());
    if (cells.length < 3 || cells[0] !== '') continue; // table rows start with a pipe
    const id = taskId(cells[1]);
    if (id) rows.push({ id, status: (cells[3] || '').toLowerCase() });
  }
  return rows;
}

// Plain-language list of places where the shared record disagrees with itself.
function problems(root) {
  const out = [];
  try {
    const base = path.join(root, DIR);
    if (!fs.existsSync(path.join(base, 'SCOPE.md'))) return out;

    // Leftover merge conflicts
    const check = ['SCOPE.md', 'SYSTEM.md', 'LOG.md']
      .concat(files(path.join(base, 'tasks')).map((f) => 'tasks/' + f))
      .concat(files(path.join(base, 'state')).map((f) => 'state/' + f));
    for (const f of check) {
      if (/^(<{7}|>{7}) /m.test(read(path.join(base, f)))) out.push(`Merge conflict left in ${f}.`);
    }

    // The same ID on two requirements
    const rows = scopeRows(root);
    const seen = {};
    rows.forEach((r) => { seen[r.id] = (seen[r.id] || 0) + 1; });
    Object.keys(seen).filter((id) => seen[id] > 1)
      .forEach((id) => out.push(`${id} is used more than once in SCOPE.md.`));

    // People against the plan
    const open = {};
    for (const p of everyone(root)) {
      const id = taskId(p.current);
      if (!id || (p.status || '').toLowerCase() !== 'open') continue;
      (open[id] = open[id] || []).push(p.person);
      const row = rows.find((r) => r.id === id);
      if (!row) out.push(`${p.person} is on ${id}, which is not in SCOPE.md.`);
      else if (row.status === 'done' || row.status === 'dropped') out.push(`${p.person} is on ${id}, but SCOPE.md marks it ${row.status}.`);
    }
    Object.keys(open).filter((id) => open[id].length > 1)
      .forEach((id) => out.push(`${id} is open for ${open[id].join(' and ')} at once.`));
  } catch { /* report what we have */ }
  return out;
}

module.exports = { teammates, handedTo, problems, taskId };
