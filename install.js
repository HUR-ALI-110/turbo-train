#!/usr/bin/env node
'use strict';
// Installs Turbo Train into a project for tools that read AGENTS.md
// (Codex, Cursor and others). Safe to run again: it replaces its own block
// and leaves everything else in the file alone.
//
//   node install.js [project-folder] [--file AGENTS.md]
const fs = require('node:fs');
const path = require('node:path');

const START = '<!-- turbo-train:start -->';
const END = '<!-- turbo-train:end -->';
const SKILL_DEST = '.turbo-train/skill';
const MARKER_RE = new RegExp('^(\\uFEFF?[ \\t]*)(' + START + '|' + END + ')[ \\t]*\\r?$', 'gm');
const PARTS = ['setup', 'team', 'grilling', 'proof', 'break-it', 'answers', 'doc-sync', 'log'];


function block(eol) {
  const core = fs.readFileSync(path.join(__dirname, 'core.md'), 'utf8')
    .replace(/`parts\/([a-z-]+\.md)`/g, '`' + SKILL_DEST + '/parts/$1`')
    .trim();
  return [START, core, END].join('\n').replace(/\r?\n/g, eol);
}

function install(targetDir, opts) {
  const dir = path.resolve(targetDir || '.');
  if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) {
    throw new Error(`${dir} is not a folder`);
  }
  const file = path.resolve(dir, (opts && opts.file) || 'AGENTS.md');
  const rel = path.relative(dir, file);
  if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) throw new Error('--file must be inside the project folder');
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) {
    throw new Error(`${file} is a folder, not a file`);
  }

  // Work out the new text first, so nothing is written if the file cannot
  // be handled safely.
  let action = 'created';
  let next = block('\n') + '\n';
  if (fs.existsSync(file)) {
    const old = fs.readFileSync(file, 'utf8');
    const eol = old.includes('\r\n') ? '\r\n' : '\n';
    // A marker only counts when it is alone on its line. A mention of it in
    // a sentence is ordinary text.
    const starts = [], ends = [];
    let m;
    MARKER_RE.lastIndex = 0;
    while ((m = MARKER_RE.exec(old))) {
      (m[2] === START ? starts : ends).push({ at: m.index + m[1].length, end: m.index + m[1].length + m[2].length });
    }
    if (starts.length > 1 || ends.length > 1 || starts.length !== ends.length ||
        (starts.length === 1 && ends[0].at < starts[0].at)) {
      throw new Error(`the Turbo Train markers in ${file} are unbalanced. Remove them by hand and run again`);
    }
    if (starts.length === 1) {
      // Splice by position so no other character in the file changes.
      next = old.slice(0, starts[0].at) + block(eol) + old.slice(ends[0].end);
    } else {
      const body = old.replace(/(\r?\n)*$/, '');
      next = (body ? body + eol + eol : '') + block(eol) + eol;
    }
    action = next === old ? 'unchanged' : 'updated';
  }

  // Copy the parts in as plain files (without the skill header) so any tool
  // can read them from inside the project.
  const skills = path.join(__dirname, 'skills');
  fs.mkdirSync(path.join(dir, SKILL_DEST, 'parts'), { recursive: true });
  for (const part of PARTS) {
    const text = fs.readFileSync(path.join(skills, part, 'SKILL.md'), 'utf8').replace(/^---[\s\S]*?---\s*/, '');
    fs.writeFileSync(path.join(dir, SKILL_DEST, 'parts', part + '.md'), text);
  }
  if (action !== 'unchanged') {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, next);
  }
  return { file, action };
}

function main(argv) {
  const args = argv.slice(2);
  const opts = {};
  let dir = '.';
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--file') opts.file = args[++i];
    else dir = args[i];
  }
  const r = install(dir, opts);
  console.log(`Turbo Train: ${r.action} ${r.file}`);
  console.log('Start your AI tool in this project. The first session runs a short set-up.');
}

if (require.main === module) {
  try { main(process.argv); } catch (err) { console.error('Turbo Train install failed: ' + err.message); process.exit(1); }
}

module.exports = { install, START, END };
