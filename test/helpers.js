const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

function tmp() { return fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'turbo-train-'))); }
function write(root, rel, text) {
  const p = path.join(root, rel);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, text);
}
function git(root, ...args) {
  return execFileSync('git', args, { cwd: root, stdio: ['ignore', 'pipe', 'ignore'] }).toString();
}
function gitRepo() {
  const r = tmp();
  git(r, 'init', '-q');
  git(r, 'config', 'user.email', 't@example.com');
  git(r, 'config', 'user.name', 'Test Person');
  return r;
}
const STATE = 'Current: R-12 checkout\nStatus: open\nNext: wire button\nLast worked: 2026-12-20\n\n## Paused\n\n- R-3 search\n';
// A project that has finished set-up, with a state file for sam-k.
function project(state) {
  const r = tmp();
  write(r, '.turbo-train/SCOPE.md', '# Scope\n');
  write(r, '.turbo-train/state/sam-k.md', state === undefined ? STATE : state);
  return r;
}
module.exports = { tmp, write, git, gitRepo, STATE, project };
