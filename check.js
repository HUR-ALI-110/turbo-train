#!/usr/bin/env node
'use strict';
// Checks that a project's shared record agrees with itself: no two people
// on one task, no ID used twice, nobody on a task the plan has closed, no
// leftover merge conflicts. Use it before a commit or in CI.
//
//   node check.js [project-folder]
// Exits 1 and lists the problems if there are any.
const path = require('node:path');
const { findRoot } = require('./lib/state');
const { problems } = require('./lib/team');

const dir = path.resolve(process.argv[2] || '.');
const root = findRoot(dir);
if (!root) {
  console.log('Turbo Train is not set up in ' + dir + '.');
  process.exit(0);
}
const found = problems(root);
if (!found.length) {
  console.log('Turbo Train: the plan, the task files and everyone\'s state are in step.');
  process.exit(0);
}
console.log('Turbo Train found ' + found.length + ' problem' + (found.length > 1 ? 's' : '') + ':');
for (const p of found) console.log('- ' + p);
process.exit(1);
