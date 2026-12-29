---
name: break-it
description: "Turbo Train part. Use after a real request is built and its proof passes, before saying done: one agent attacks the feature, a different agent fixes the bugs it finds."
---

# Break it, then fix it

Run this after a real request is built and its proof passes, before you say
done. Skip it for small requests.

## 1. Attack

Hand the attack to a separate agent if your tool has subagents. Give it the
acceptance checks from the task file and how to run the app, not your own
reasoning: it should come fresh. With no subagents, do it
yourself as a separate pass.

The tester tries to break the feature and does not fix anything. Scale the
effort to the feature, and try every tactic that applies:

- empty, wrong, huge, or oddly formatted input; emoji and other languages
- limits: zero, one, the maximum, one past the maximum
- doing it twice, very fast, or in the wrong order
- refresh, back button, or closing halfway through
- not logged in, or logged in as someone without the right
- the network or an API failing or being slow
- two tabs or two people at once
- data that already exists, or is missing
- unsafe input and reaching someone else's data
- small screens
- features next to this one that used to work

## 2. Write the bugs down

Add each bug to the task file under `## Bugs`:

```
B-1 | blocks / serious / minor | open
Steps to reproduce: ...
Expected: ...  Actual: ...
```

## 3. Fix

Start a new agent as the fixer: never the tester and, where your tool has
subagents, not you. Hand it the bug list. For each bug it reproduces first
(a failing test where possible), fixes, shows the same steps now pass, and
marks it `fixed`.

## 4. Attack again

A tester agent re-runs every reproduction and attacks around the fixes.
Repeat steps 1 to 3 for at most three rounds, then stop.

## 5. Report

Short: tactics tried, a table of bugs found, fixed and still open,
and a "Not verified:" line for tactics you could not try. Never say done
with a `blocks` bug open. Open bugs go to the person: fix now, add to
`SCOPE.md`, or accept. Add one line to the log.
