---
name: grilling
description: "Turbo Train part. Use before building a new feature: asks from the owner, user, marketing and design angles, with options to pick from."
---

# Grilling a new feature

Read this before building any real request. The aim is to find out what the
person actually wants before code is written.

## Four angles

Ask from each angle that matters for this feature. Skip an angle only when
the answer is already in `.turbo-train/SCOPE.md` or the task file.

- **Owner:** what is it for, how will we know it worked, what is out of scope?
- **User:** who uses it, what are they trying to do, what happens when it goes wrong?
- **Marketing:** how would this be described in one line, and what makes it worth using?
- **Design:** where does it live on screen, what does the person see first, what are the empty, loading and error states?

## How to ask

- One question at a time. At most five questions per feature.
- Every question comes with two to four concrete options and the one you
  would pick, with a one-line reason. The person should be able to answer
  with a letter.
- Build each question on the last answer. Do not read out a checklist.
- Do not ask what the project files already answer.
- If the person says "you decide", decide, say what you chose, and move on.

Example:

> Where should the export button live?
> A. On the report page toolbar (recommended: that is where people already are)
> B. In the account menu
> C. Both

## When to stop

Stop as soon as you can write acceptance checks: short statements that can
be tested as true or false. Write them into the task file, then show them
and ask for a yes before building.

If five questions were not enough, write down what is still open as an
assumption in the task file and say so plainly.
