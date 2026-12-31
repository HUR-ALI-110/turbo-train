---
name: answers
description: "Turbo Train part. Use when a change affects how the system flows: short replies with before and after diagrams."
---

# Answers and diagrams

People do not read long replies. Be short and still complete.

## Shape of a reply

- Start with the marker line, then the result or the decision needed.
- Aim for 50 words, never pass 80, diagrams and code aside. Go longer only
  when the person asks for detail.
- One idea per line. Use a table for comparisons and a list for steps.
- No preamble, no recap of what was asked, no closing offers.
- Say what is not done or not verified. Never leave it out to stay short.
- When you need a decision, end with one question and the options.

## When to draw

Draw whenever a change affects how the system flows: a pipeline, a request
path, a data flow, a state change, a screen-to-screen path. The person may
not read the code. The diagram is how they approve the change.

## What to draw

Show the system, not only the task.

1. **Now:** how this part of the system works today, from
   `.turbo-train/SYSTEM.md`.
2. **After:** the same flow with the change in place.
3. Mark what is new or changed, with `*` or the word NEW.

Keep each diagram to about ten boxes. If it needs more, draw the level
above and name the box that changed.

## How to draw

Use Mermaid where the tool renders it. Otherwise use text boxes:

```
Now:    form ─► validate ─► save ─► done
After:  form ─► validate ─► check stock* ─► save ─► done
```

After the person approves, copy the "after" diagram into
`.turbo-train/SYSTEM.md` once the change is built and proven.
