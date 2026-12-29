---
name: log
description: "Turbo Train part. Use when a requirement arrives, changes or conflicts with an earlier one: the log format and how to handle conflicts and overruling."
---

# The log and conflicts

`.turbo-train/LOG.md` records what was asked for and what changed, so nothing
agreed is lost and contradictions can be caught.

## What to log

- every requirement, in the person's own words where possible
- every change to a requirement, and every remark that affects one
- every decision the person makes (priority, pause, drop, option picked)
- every small request done, in one line

Do not log questions, explanations or your own reasoning.

## Entry format

One line each, added at the end. Never edit or delete old lines.

```
YYYY-MM-DD | <who> (<role>) | <R-id or -> | <text>
```

A remark passed on from someone else is logged as theirs:

```
2026-12-28 | Dana (client) via Sam | R-7 | wants export as PDF, not CSV
```

`who` and `role` come from the set-up. If you do not know who said
something, ask once.

## Finding entries

Never read the whole log. Search it for the requirement ID or a key word.

## Conflicts

Before acting on a real request, search the log and `SCOPE.md` for anything
it contradicts. If you find something:

1. Quote both: the logged line and the new request.
2. Ask which stands.
3. Update `SCOPE.md` and add a log line recording the change.

## Overruling someone else's requirement

If the logged requirement came from another person, the person at the
keyboard may still overrule it. Keep the original line and end the new one
with:

```
| not confirmed by <name>
```

Mention the unconfirmed change in your reply, and keep the mark in
`SCOPE.md` until that person agrees. Then add a line saying they confirmed.
