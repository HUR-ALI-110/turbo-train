---
name: team
description: "Turbo Train part. Use when other people also work on this project: before starting or switching a task, when handing work over, and when the shared record has a conflict."
---

# Working in a team

Use this when other people have state files in `.turbo-train/state/`. Each
person has one open task. The plan, the log and the task files are shared
through git, so they must stay true for everyone.

## Before you start or switch

1. Pull, so you see what others changed.
2. Look at what each teammate has open: the Team list given at session
   start, or the other state files.
3. **One owner per task.** If the task is open for someone else, say who
   has it and ask: wait, ask them to hand it over, or pick something else.
4. **Overlap.** Each task file has a `Touches:` line (files, screens,
   flows). Fill it in for yours. If it overlaps another open task, name the
   person and the overlap, and ask how to split or order the work.

## While you work

- Never edit another person's state file.
- A change to agreed behaviour in `SCOPE.md` or `SYSTEM.md` that affects
  someone else's open task: say whose task it affects before making it.
- Commit record changes with the code they describe. When a task starts,
  pauses, finishes or changes hands, offer to push so the team sees it.

## Handing over

In the task file add `Handed to: <name> (from <you>)`, where it stopped and
what comes next. Set your own state to none and add a log line. When you
are the one receiving: make it your current task and replace the line with
`Owner: <you>`.

## New requirement IDs

Pull first, then take the next free number. If a merge leaves two
requirements with one ID, renumber the newer one, rename its task file, and
log it.

## Merge conflicts in the record

- `LOG.md`: keep both sides, in date order.
- `SCOPE.md`: keep both rows. If one row was changed two ways, quote both
  and ask.
- Task files and `SYSTEM.md`: ask who is right. Never drop a side silently.

## Checking the record

`node check.js` (from the Turbo Train folder) lists: two
people on one task, an ID used twice, someone on a task the plan has
closed, leftover conflicts. Fix them before going on.
