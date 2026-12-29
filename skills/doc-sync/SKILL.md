---
name: doc-sync
description: "Turbo Train part. Use after any code change: keeps the .turbo-train files and project docs true to the code."
---

# Keeping docs and code the same

The files in `.turbo-train/` are the source of truth for people who will not
read the code. They are only useful if they are true.

## After every code change

1. Update the task file: what was done, what is left.
2. If a flow, screen, data shape or setting changed, update
   `.turbo-train/SYSTEM.md`.
3. If the change makes any existing project doc false (README, API docs,
   setup guides), fix that part too.
4. Update the state file: next step and today's date.

Make the smallest edit that keeps each file true. Change the lines that are
now wrong. Do not rewrite sections or add history; history goes in
`.turbo-train/LOG.md`.

## What to re-check

Only the parts the change touched. Do not re-read every doc on every edit.

## When code and docs disagree

Stop and say so before continuing:

- quote the doc line and name the code that differs
- say which one you think is right and why
- ask the person which stands, then fix the other

Never silently change a doc to match code you did not write in this task.
The doc may be the agreed behaviour and the code the bug.

## When a requirement changes

Change `.turbo-train/SCOPE.md` first, then the code, then `SYSTEM.md`. The
scope file always shows what is agreed now. What it used to say is in the
log.
