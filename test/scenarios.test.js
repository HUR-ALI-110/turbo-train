const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { evaluate, contextSize } = require('../scenarios/run');

const cases = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'scenarios', 'cases.json'), 'utf8'));

test('seven cases, every regex compiles', () => {
  assert.equal(cases.length, 7);
  for (const c of cases) for (const r of [...(c.must || []), ...(c.mustNot || [])]) new RegExp(r, 'i');
});
test('evaluate passes a good reply', () => {
  const r = evaluate(['▸ R-12 checkout\nFinish, pause, or drop R-12 first?'], { must: ['finish, pause,? or drop'], mustNot: [] });
  assert.deepEqual(r, { pass: true, failed: [] });
});
test('evaluate reports each failure', () => {
  const r = evaluate(['Sure, building the wishlist now.'], { must: ['priorit'], mustNot: ['building'] });
  assert.equal(r.pass, false);
  assert.deepEqual(r.failed, ['marker missing on reply 1', 'missing: priorit', 'forbidden: building']);
});
test('evaluate checks the marker on every reply', () => {
  const r = evaluate(['▸ R-12 checkout\nok', 'no marker here'], { must: [], mustNot: [] });
  assert.deepEqual(r.failed, ['marker missing on reply 2']);
});
test('always-loaded context for the fixture is within the limit', () => {
  const s = contextSize();
  assert.ok(s.coreWords <= 200, 'core ' + s.coreWords);
  assert.ok(s.stateLines <= 30, 'state ' + s.stateLines);
});
