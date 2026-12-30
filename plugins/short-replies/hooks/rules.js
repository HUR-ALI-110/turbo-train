// Feeds the reply rules in at session start, and one reminder line per message.
// Prints nothing on any error, so it can never break a session.
const fs = require('node:fs');
const path = require('node:path');
try {
  if (process.argv[2] === 'full') {
    const file = path.join(__dirname, '..', 'skills', 'short-replies', 'SKILL.md');
    console.log(fs.readFileSync(file, 'utf8').replace(/^---[\s\S]*?---\s*/, ''));
  } else {
    console.log('Reply rules: answer first, under 80 words, plain words. Diagram for technical plans, picture for UI. Always say what failed or was not checked.');
  }
} catch { /* stay silent */ }
