---
name: setup
description: "Turbo Train part. Use when the .turbo-train folder is missing or the person has no state file: first-session set-up."
---

# First-session set-up

Run this when `.turbo-train/SCOPE.md` is missing, or when this person has no
state file. Keep it short. Ask one thing at a time.

## A. The person

1. Ask their name and role (owner, client, developer, or their own word).
2. Write the name to `.turbo-train/.me` and add `.turbo-train/.me` to `.gitignore`.
3. Create `.turbo-train/state/<name>.md`. The file name is the name in lower
   case; anything that is not a letter or digit becomes a dash
   (`Pat O'Brien` is `pat-o-brien.md`). Use exactly these lines, at most 30 lines in all:

   ```
   Current: none
   Status: none
   Next: -
   Last worked: YYYY-MM-DD

   ## Paused
   ```

If `.turbo-train/SCOPE.md` already exists, stop here.

## B. The project

4. Create in `.turbo-train/`, plus empty `tasks/` and `proof/` folders:
   - `SCOPE.md`: Goal; a Requirements table (ID, Requirement, Status,
     Asked by, Task file), highest priority first; Out of scope.
   - `SYSTEM.md`: How to run (start command, address, test user name);
     Main flows as diagrams; Parts.
   - `LOG.md`: one line each, `YYYY-MM-DD | <who> (<role>) | <R-id or -> | <text>`.
   - Task files `tasks/R-<id>-<name>.md`: Requirement, Decisions,
     Touches, Acceptance
     checks, Progress, Proof, Bugs.
   - `.gitattributes` with the line `LOG.md merge=union`, so two
     people's log lines merge.
5. Read the project: README, main entry points, routes or screens, config.
   - **Existing project:** draft `SCOPE.md` (the goal, and what is built,
     half built and planned) and `SYSTEM.md` (the main flows as diagrams,
     and how to run the dev version).
   - **New project:** ask what is being built and for whom, then draft
     both from the answers.
6. Show the drafts in short form and ask the person to confirm or correct
   them. They are not the source of truth until confirmed.
7. Ask which item is the current task. Write it to the state file.
8. Add a first line to `LOG.md` recording the set-up.

## Rules

- Give every requirement an ID: `R-1`, `R-2`, and so on.
- Mark anything you guessed with `(assumed)` so the person can spot it.
- Half-built work you find goes in `SCOPE.md` as `in progress`, so it is
  not forgotten.
- Never write secrets into these files. For a test login, store the user
  name only.
- `.turbo-train/` is committed and shared with the team, except `.me`.
