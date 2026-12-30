# Contributing to Turbo Train

Thanks for helping make it better. Anyone can propose a change.

## Ways to help

- **Report a problem.** Open an issue. Say which tool you use (Claude Code,
  Codex, Cursor), what you typed, what happened, and what you expected.
- **Share a prompt that broke it.** A message that made the AI drop the
  marker, skip the log or build without asking is the most useful report
  there is.
- **Propose a change.** Fork the repository, make the change on a branch,
  and open a pull request.

## Before you open a pull request

```bash
npm test
```

```bash
npm run stress
```

Both must pass. They need Node.js 18 or later and nothing else.

If you changed how the AI should behave (the core rules or a part), also
add or update a scenario in `scenarios/`, and say in the pull request
whether you ran it:

```bash
npm run scenarios
```

Scenarios call a real AI and cost usage, so running them is optional for
contributors. A maintainer will run them before merging.

## Rules that keep it small

| | Limit | Why |
|---|---|---|
| `core.md` | 200 words | It is loaded on every session, for every user |
| Each part in `skills/` | 400 words | Parts load only when needed, but still cost tokens |
| A person's state file | 30 lines | It is fed in at every session start |

The tests enforce these. If you need to add words to the core, cut the same
number somewhere else.

## Releasing

Raise the version in `.claude-plugin/plugin.json` and `package.json` with
every change to the plugin. People who already installed it only get an
update when the version goes up.

## Where things are

| Path | What it is |
|---|---|
| `core.md` | The always-loaded rules |
| `skills/` | The on-demand parts, one folder each |
| `hooks/` | The three Claude Code hooks |
| `lib/` | Shared code for the hooks |
| `install.js` | Installer for tools that read AGENTS.md |
| `check.js` | Checks that a project's shared record agrees with itself |
| `test/` | Unit tests |
| `stress/` | Generated hostile inputs for the scripts |
| `scenarios/` | Behaviour tests against a real AI |

## Good first contributions

- Behaviour results for Codex or Cursor. They are untested so far.
- Running a scenario several times and reporting how often it passes.
- A plugin icon.
- Translations of the README.

## Licence

By contributing you agree that your work is released under the MIT licence.
