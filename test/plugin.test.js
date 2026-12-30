// Formats checked against the Claude Code docs and CLI 2.1.358 on 2026-12-28:
// manifest at .claude-plugin/plugin.json, hooks at hooks/hooks.json,
// ${CLAUDE_PLUGIN_ROOT} for the install folder, SessionStart stdout is added
// to the context, Stop blocks with {"decision":"block","reason":...}.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const json = (p) => JSON.parse(fs.readFileSync(path.join(root, p), 'utf8'));

test('manifest names the plugin', () => {
  const m = json('.claude-plugin/plugin.json');
  assert.equal(m.name, 'turbo-train');
  assert.equal(m.version, json('package.json').version);
  assert.ok(m.description);
});
test('hooks.json registers session start, edit tracking and stop', () => {
  const h = json('hooks/hooks.json').hooks;
  assert.deepEqual(Object.keys(h).sort(), ['PostToolUse', 'SessionStart', 'Stop']);
  assert.equal(h.PostToolUse[0].matcher, 'Edit|Write|MultiEdit|NotebookEdit');
  const cmd = (ev) => h[ev][0].hooks[0];
  for (const [ev, file] of [['SessionStart', 'session-start.js'], ['PostToolUse', 'track-edit.js'], ['Stop', 'stop-check.js']]) {
    assert.equal(cmd(ev).type, 'command');
    assert.ok(cmd(ev).command.startsWith('node '));
    assert.ok(cmd(ev).command.includes('${CLAUDE_PLUGIN_ROOT}/hooks/' + file));
    assert.ok(fs.existsSync(path.join(root, 'hooks', file)));
  }
});
test('marketplace lists the plugin at the repo root', () => {
  const m = json('.claude-plugin/marketplace.json');
  assert.equal(m.plugins[0].name, 'turbo-train');
  assert.equal(m.plugins[0].source, './');
});
test('short-replies is listed, and its hook prints the rules and a one-line reminder', () => {
  const { execFileSync } = require('node:child_process');
  const e = json('.claude-plugin/marketplace.json').plugins.find((x) => x.name === 'short-replies');
  const dir = path.join(root, e.source);
  assert.equal(JSON.parse(fs.readFileSync(path.join(dir, '.claude-plugin/plugin.json'), 'utf8')).name, 'short-replies');
  const run = (...a) => execFileSync('node', [path.join(dir, 'hooks/rules.js'), ...a]).toString();
  assert.ok(run('full').startsWith('# Short replies'));
  assert.equal(run().trim().split('\n').length, 1);
});
