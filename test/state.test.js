const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const fs = require('node:fs');
const { tmp, write, STATE } = require('./helpers');
const { findRoot, slug, personId, readState, daysSince } = require('../lib/state');

test('slug', () => {
  assert.equal(slug('Hur Ali'), 'hur-ali');
  assert.equal(slug('  Zoë  Müller '), 'zoë-müller');
  assert.equal(slug('!!!'), 'me');
  assert.equal(slug('../../etc'), 'etc');
});
test('personId prefers env, then .me', () => {
  const root = tmp();
  write(root, '.turbo-train/.me', 'Sam K\n');
  assert.equal(personId(root, { TURBO_TRAIN_PERSON: 'Ann' }), 'ann');
  assert.equal(personId(root, {}), 'sam-k');
});
test('personId falls back without .me', () => {
  const root = tmp();
  fs.mkdirSync(path.join(root, '.turbo-train'));
  assert.equal(typeof personId(root, {}), 'string');
  assert.ok(personId(root, {}).length > 0);
});
test('findRoot walks up and returns null outside', () => {
  const root = tmp();
  write(root, '.turbo-train/LOG.md', '');
  write(root, 'a/b/x.txt', '');
  assert.equal(findRoot(path.join(root, 'a', 'b')), root);
  assert.equal(findRoot(tmp()), null);
});
test('readState parses the template fields', () => {
  const root = tmp();
  write(root, '.turbo-train/state/sam-k.md', STATE);
  const s = readState(root, 'sam-k');
  assert.deepEqual({ current: s.current, status: s.status, next: s.next, lastWorked: s.lastWorked },
    { current: 'R-12 checkout', status: 'open', next: 'wire button', lastWorked: '2026-12-20' });
  assert.equal(s.raw, STATE);
  assert.equal(readState(root, 'nobody'), null);
});
test('readState tolerates missing fields', () => {
  const root = tmp();
  write(root, '.turbo-train/state/x.md', 'garbage\n');
  const s = readState(root, 'x');
  assert.equal(s.current, null);
  assert.equal(s.lastWorked, null);
});
test('findRoot ignores a stray .turbo-train in the home folder', () => {
  const os = require('node:os');
  const home = tmp();
  write(home, '.turbo-train/LOG.md', '');
  write(home, 'proj/x.txt', '');
  const real = os.homedir;
  os.homedir = () => home;
  try { assert.equal(findRoot(path.join(home, 'proj')), null); } finally { os.homedir = real; }
});
test('daysSince', () => {
  const now = new Date(2026, 11, 28, 10, 0, 0);
  assert.equal(daysSince('2026-12-20 (Sun)', now), 8);
  assert.equal(daysSince('2026-12-20', now), 8);
  assert.equal(daysSince('2026-12-28', now), 0);
  assert.equal(daysSince('yesterday', now), null);
  assert.equal(daysSince('YYYY-MM-DD', now), null);
  assert.equal(daysSince(null, now), null);
});
