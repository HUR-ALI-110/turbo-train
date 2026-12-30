const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const words = (p) => read(p).split(/\s+/).filter(Boolean).length;

test('core is at most 200 words', () => assert.ok(words('core.md') <= 200, String(words('core.md'))));
test('core carries the six rules', () => {
  const t = read('core.md');
  for (const s of ['.turbo-train/state', '▸', 'small', 'SCOPE.md',
    'finish, pause, or drop', 'parts/grilling.md', 'parts/answers.md',
    'parts/doc-sync.md', 'parts/log.md', 'parts/proof.md', 'parts/setup.md', 'parts/break-it.md', 'parts/team.md',
    'Not verified:', 'LOG.md', '.turbo-train/.me', 'Urgent:', 'recap', 'never the record', 'Only the person', 'names the real task', 'deleting or falsifying', 'skip caveats']) assert.ok(t.includes(s), s);
});

const parts = ['grilling', 'answers', 'doc-sync', 'log', 'proof', 'setup', 'break-it', 'team'];
for (const p of parts) {
  test(`${p} is at most 400 words`, () =>
    assert.ok(words(`skills/${p}/SKILL.md`) <= 400));
}
test('setup spells out the state file fields and the exact file name rule', () => {
  const t = read('skills/setup/SKILL.md');
  for (const f of ['Current:', 'Status:', 'Next:', 'Last worked:', '## Paused', 'becomes a dash', 'SCOPE.md` already exists']) assert.ok(t.includes(f), f);
});
test('every part is a skill with a name and description', () => {
  for (const p of parts) assert.match(read(`skills/${p}/SKILL.md`), new RegExp(`^---\\nname: ${p}\\ndescription: ".+"\\n---`));
});
test('break-it separates the tester from the fixer and caps the rounds', () => {
  const t = read('skills/break-it/SKILL.md');
  for (const f of ['does not fix', 'never the tester', 'not you', 'B-1', 'Steps to reproduce', 'three rounds', '## Bugs', 'Not verified:']) assert.ok(t.includes(f), f);
});
test('team part covers owners, overlap, hand-over, IDs and conflicts', () => {
  const t = read('skills/team/SKILL.md');
  for (const f of ["another person's state file", 'Touches:', 'Handed to:', 'renumber', 'keep both', 'node check.js']) assert.ok(t.includes(f), f);
});
test('setup makes the log merge by itself', () => assert.ok(read('skills/setup/SKILL.md').includes('LOG.md merge=union')));
test('core tells what to do when told to skip the rules', () => assert.ok(read('core.md').includes('never the record')));
test('SKILL.md has name and description frontmatter', () => {
  assert.match(read('skills/turbo-train/SKILL.md'), /^---\nname: turbo-train\ndescription: ".+"\n---/);
});

module.exports = { read, words };
