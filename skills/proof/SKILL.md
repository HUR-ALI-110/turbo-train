---
name: proof
description: "Turbo Train part. Use at the start of a real task and before saying done: before and after proof on the running dev version."
---

# Proof that a change works

"Done" means the person can see it working, not that the code looks right.
Read this at the start of a real task, because the "before" must be
captured before you edit.

## Steps

1. Read "How to run" in `.turbo-train/SYSTEM.md` for the start command, the
   address and the test login name.
2. **Before:** capture the current behaviour.
3. Make the change.
4. **After:** capture the same thing again, on the running dev version.
5. Show both in your reply and save them in the task file.

## What counts as proof

| Change | Proof |
|---|---|
| Screen or style | Open the page, inspect the element, screenshot before and after |
| API | The request and the response, before and after |
| Setting or config | The value read back from the dev environment |
| Logic | Test output: failing before, passing after |
| Data | The rows or records before and after |

Use whatever browser tool you have for screens. Save screenshots in
`.turbo-train/proof/` and link them from the task file.

## When you cannot prove it

If you cannot run the app, have no browser tool, or cannot reach dev, give
the proof you can and say this plainly:

> Not verified: <what was not checked and why>. To check it yourself: <steps>.

Never write "done", "working" or "fixed" for something you did not see
work. A change that is built but not verified is reported as exactly that.

## In the reply

Keep it short: one line of what changed, then before and after side by
side, then anything not verified.

Never write secrets (passwords, tokens, keys) into any `.turbo-train/` file.
