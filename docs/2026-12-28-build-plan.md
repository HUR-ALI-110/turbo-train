# Turbo Train Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship Turbo Train: an always-on guard (small core + on-demand parts + Claude Code hooks) that keeps AI-assisted product work tied to the agreed scope.

**Architecture:** Content is Markdown: one core block of rules, six on-demand part files, and templates for the user's `.turbo-train/` folder. Two small Node scripts act as Claude Code hooks (session start, stop check) on top of one shared state library. A third script installs the core into AGENTS.md for tools without hooks.

**Tech Stack:** Markdown, Node.js 18+ with no dependencies, `node --test`, git.

**Spec:** `docs/2026-12-28-design.md`

## Global Constraints

- Core block: at most 200 words.
- Each part file: at most 400 words.
- State file: at most 30 lines.
- Five file kinds in the user's project: `state/<person>.md`, `SCOPE.md`, `tasks/<id>-<name>.md`, `SYSTEM.md`, `LOG.md`. `proof/` holds screenshots only.
- Works on Windows, Mac and Linux: no shell scripts, no path separators hard-coded, no dependencies.
- Hooks never crash a session: on any unexpected error they exit 0 and print nothing.
- No secrets are written to any file.
- The guard asks and never refuses.
- Reply marker format: `▸ <task-id> <short name>`, or `▸ no open task`.
- All paths below are relative to `/home/user/turbo-train/`.

## Review Focus

1. Project with no `.turbo-train/` yet: session-start hook must feed the core plus a pointer to set-up, not fail. (Task 4)
2. Project that is not a git repository: stop check must pass silently. (Task 5)
3. Stop hook called again after it already blocked (`stop_hook_active: true`): must pass, or the session loops forever. (Task 5)
4. AGENTS.md that already has content, or already has an Turbo Train block: install must keep the content and not duplicate the block. (Task 7)
5. Person name with spaces, capitals or non-Latin letters, and a state file with a missing or malformed date: must give a safe file name and "unknown" days, not a crash. (Task 3)

---

### Task 1: Repository and core rules

**Files:**
- Create: `package.json`, `.gitignore`, `core.md`
- Test: `test/content.test.js`

**Interfaces:**
- Produces: `core.md` (read by Tasks 4 and 7). `test/content.test.js` exports nothing; it gains more tests in Task 2. Helper inside it: `words(path) -> number` (split on whitespace).

- [ ] **Step 1: Initialise**

`git init`; `package.json` with `"name": "turbo-train"`, `"private": true`, `"scripts": {"test": "node --test"}`, `"engines": {"node": ">=18"}`. `.gitignore`: `node_modules`, `scenarios/out`.

- [ ] **Step 2: Write the failing test**

```js
test('core is at most 200 words', () => assert.ok(words('core.md') <= 200));
test('core carries the six rules', () => {
  const t = fs.readFileSync('core.md', 'utf8');
  for (const s of ['.turbo-train/state', '▸', 'small', 'SCOPE.md',
                   'finish, pause, or drop', 'parts/grilling.md',
                   'not verified', 'LOG.md'])
    assert.ok(t.includes(s), s);
});
```

- [ ] **Step 3: Run** `npm test` — Expected: FAIL, `core.md` not found.

- [ ] **Step 4: Write `core.md`**

The six rules from spec section 7.2, plus the request-sorting table from 7.7 compressed to one line each. It must name each part file by path (`parts/grilling.md`, `parts/answers.md`, `parts/doc-sync.md`, `parts/log.md`, `parts/proof.md`, `parts/setup.md`) with the moment to read it: grilling and proof at the start of a real request, answers when a flow changes, doc-sync and log before saying done, setup when `.turbo-train/` is missing.

- [ ] **Step 5: Run** `npm test` — Expected: PASS.

- [ ] **Step 6: Commit** `git add -A && git commit -m "add core rules"`

---

### Task 2: Parts, templates and skill entry

**Files:**
- Create: `skills/turbo-train/SKILL.md`
- Create: `skills/turbo-train/parts/{grilling,answers,doc-sync,log,proof,setup}.md`
- Create: `skills/turbo-train/templates/{state,SCOPE,task,SYSTEM,LOG}.md`
- Modify: `test/content.test.js`

**Interfaces:**
- Consumes: `words()` from Task 1.
- Produces: the state template's field names, which Task 3 parses: lines `Current: <id> <name>`, `Status: <open|paused|none>`, `Next: <text>`, `Last worked: <YYYY-MM-DD>`, then a `## Paused` list.

- [ ] **Step 1: Write the failing tests**

```js
const parts = ['grilling','answers','doc-sync','log','proof','setup'];
for (const p of parts)
  test(`${p} is at most 400 words`, () =>
    assert.ok(words(`skills/turbo-train/parts/${p}.md`) <= 400));
test('state template has the parsed fields and at most 30 lines', () => {
  const t = fs.readFileSync('skills/turbo-train/templates/state.md', 'utf8');
  for (const f of ['Current:', 'Status:', 'Next:', 'Last worked:', '## Paused'])
    assert.ok(t.includes(f), f);
  assert.ok(t.split('\n').length <= 30);
});
test('SKILL.md has name and description frontmatter', () => {
  const t = fs.readFileSync('skills/turbo-train/SKILL.md', 'utf8');
  assert.match(t, /^---\nname: turbo-train\ndescription: .+\n---/);
});
```

- [ ] **Step 2: Run** `npm test` — Expected: FAIL, files not found.

- [ ] **Step 3: Write the six parts**

Content comes from the spec, one part each:
- `grilling.md`: 7.3 Grilling (four angles, five-question cap, options with a recommended pick, stop when acceptance checks can be written).
- `answers.md`: 7.3 Answers and diagrams (about 120 words, current flow and flow after, changed steps marked, Mermaid or text boxes).
- `doc-sync.md`: 7.3 Doc sync plus 7.7 "Doc sync covers".
- `log.md`: 7.3 Log and conflicts, 7.7 "Who said it", and the overruling rule from section 9. Entry format: `YYYY-MM-DD | <who> (<role>)[ via <relayer>] | <R-id or -> | <text>`. Overrule entries end with `| not confirmed by <name>`.
- `proof.md`: 7.3 Proof plus 7.7 Proof (before captured first; browser tool if present; `.turbo-train/proof/`; "not verified" wording).
- `setup.md`: 7.7 "Install and first session" third bullet: ask name and role, write `.turbo-train/.me`, create the folder from the templates, draft `SCOPE.md` and `SYSTEM.md` from the repo, ask the person to confirm, add `.turbo-train/.me` to `.gitignore`.

- [ ] **Step 4: Write the five templates and `SKILL.md`**

`SKILL.md` description: "Use at the start of every conversation and before every reply in a project being built with AI: keeps work tied to the agreed scope, one open task, proof before done." Body: the text of `core.md` reference ("follow the core rules") and the list of parts with when to read each. Requirement IDs in `SCOPE.md` are `R-<number>`.

- [ ] **Step 5: Run** `npm test` — Expected: PASS.

- [ ] **Step 6: Commit** `git commit -am "add parts, templates and skill entry"` (after `git add -A`)

---

### Task 3: State library

**Files:**
- Create: `lib/state.js`
- Test: `test/state.test.js`

**Interfaces:**
- Produces:
  - `findRoot(cwd: string) -> string | null` — nearest ancestor containing `.turbo-train/`.
  - `slug(name: string) -> string` — lower-case, non-letters/digits (Unicode-aware) to `-`, trimmed; empty result gives `"me"`.
  - `personId(root: string, env: object) -> string` — `env.TURBO_TRAIN_PERSON`, else contents of `.turbo-train/.me`, else `git config user.name`, else `"me"`; always passed through `slug`.
  - `readState(root: string, person: string) -> {current, status, next, lastWorked, raw} | null` — null when the file is missing; missing fields are `null`.
  - `daysSince(dateStr: string | null, now: Date) -> number | null` — whole days; null for missing or malformed dates.

- [ ] **Step 1: Write the failing tests**

```js
test('slug', () => {
  assert.equal(slug('Hur Ali'), 'hur-ali');
  assert.equal(slug('  Zoë  Müller '), 'zoë-müller');
  assert.equal(slug('!!!'), 'me');
});
test('personId prefers env, then .me', () => { /* temp dir with .turbo-train/.me = "Sam K" */
  assert.equal(personId(root, { TURBO_TRAIN_PERSON: 'Ann' }), 'ann');
  assert.equal(personId(root, {}), 'sam-k');
});
test('findRoot walks up and returns null outside', () => { /* root/a/b -> root; os.tmpdir() fresh dir -> null */ });
test('readState parses the template fields', () => {
  /* state/sam-k.md with Current: R-12 checkout, Status: open, Next: wire button, Last worked: 2026-12-20 */
  assert.deepEqual(pick(readState(root, 'sam-k')),
    { current: 'R-12 checkout', status: 'open', next: 'wire button', lastWorked: '2026-12-20' });
  assert.equal(readState(root, 'nobody'), null);
});
test('daysSince', () => {
  const now = new Date('2026-12-28T10:00:00Z');
  assert.equal(daysSince('2026-12-20', now), 8);
  assert.equal(daysSince('yesterday', now), null);
  assert.equal(daysSince(null, now), null);
});
```

- [ ] **Step 2: Run** `node --test test/state.test.js` — Expected: FAIL, cannot find module.
- [ ] **Step 3: Implement the five functions in `lib/state.js`.** `git config` via `child_process.execFileSync` inside try/catch.
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** `git add -A && git commit -m "add state library"`

---

### Task 4: Session-start hook

**Files:**
- Create: `hooks/session-start.js`
- Test: `test/session-start.test.js`

**Interfaces:**
- Consumes: `findRoot`, `personId`, `readState`, `daysSince` from Task 3; `core.md`.
- Produces: `buildContext(cwd: string, env: object, now: Date) -> string`, and a CLI that reads hook JSON on stdin (uses its `cwd`, falling back to `process.cwd()`) and prints the context.

Output of `buildContext`, in order: the text of `core.md`; then one of
- no `.turbo-train/`: `Turbo Train is not set up in this project. Read parts/setup.md and run the set-up before other work.`
- no state file for this person: `No state file for <person>. Read parts/setup.md, person step only.`
- otherwise: the raw state file, then `Days since last work: <n>` (or `unknown`), and when n >= 3: `Open with a 3-line recap: where they stopped, what is half done, the next step.`

- [ ] **Step 1: Write the failing tests** — one per branch above, asserting the quoted line is present and the core text is present in all; plus `n = 2` has no recap line and a malformed date gives `Days since last work: unknown`.
- [ ] **Step 2: Run** `node --test test/session-start.test.js` — Expected: FAIL.
- [ ] **Step 3: Implement.** The CLI wraps everything in try/catch and exits 0 with no output on error.
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** `git add -A && git commit -m "add session-start hook"`

---

### Task 5: Stop check hook

**Files:**
- Create: `hooks/stop-check.js`
- Test: `test/stop-check.test.js`

**Interfaces:**
- Consumes: `findRoot` from Task 3.
- Produces: `check(input: {cwd: string, stop_hook_active?: boolean}) -> {block: boolean, reason?: string}`, and a CLI that reads hook JSON on stdin and, when blocking, prints `{"decision":"block","reason":"<reason>"}`.

Rule: block only when all hold: `stop_hook_active` is not true; `.turbo-train/` exists; the folder is a git work tree; `git status --porcelain` lists at least one path outside `.turbo-train/`; and lists none inside `.turbo-train/`. Reason text: `Code changed but .turbo-train/ did not. Update the task file and LOG.md, show proof or say "not verified", then finish.`

- [ ] **Step 1: Write the failing tests** (each builds a temp git repo)

```js
test('blocks when code changed and .turbo-train did not', ...);   // block === true, reason includes 'LOG.md'
test('passes when .turbo-train also changed', ...);               // block === false
test('passes with a clean tree', ...);
test('passes when stop_hook_active is true', ...);
test('passes outside a git repo', ...);
test('passes with no .turbo-train folder', ...);
```

- [ ] **Step 2: Run** `node --test test/stop-check.test.js` — Expected: FAIL.
- [ ] **Step 3: Implement.** `git` via `execFileSync` with `cwd`; any thrown error returns `{block: false}`.
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** `git add -A && git commit -m "add stop check hook"`

---

### Task 6: Claude Code plugin wiring

**Files:**
- Create: `.claude-plugin/plugin.json`, `hooks/hooks.json`
- Test: `test/plugin.test.js`

**Interfaces:**
- Consumes: `hooks/session-start.js`, `hooks/stop-check.js`.

- [ ] **Step 1: Check the current Claude Code docs** for the plugin manifest fields, the hooks file location and format, the plugin-root variable, how SessionStart output reaches the context, and the Stop hook's blocking output. Record what you found in a comment block at the top of `test/plugin.test.js`. If the Stop output format differs from Task 5, change Task 5's CLI and its test to match.
- [ ] **Step 2: Write the failing test** — both JSON files parse; `hooks.json` registers exactly two events, session start and stop; each command runs `node` on the matching script under the plugin root; both scripts exist.
- [ ] **Step 3: Run** `node --test test/plugin.test.js` — Expected: FAIL.
- [ ] **Step 4: Write the two JSON files.** Plugin name `turbo-train`, version `0.1.0`.
- [ ] **Step 5: Run** `npm test` — Expected: all PASS. If the `claude` CLI is present, also run its plugin validation command on the repo and expect no errors.
- [ ] **Step 6: Commit** `git add -A && git commit -m "wire claude code plugin"`

---

### Task 7: Install script for other tools

**Files:**
- Create: `install.js`
- Test: `test/install.test.js`

**Interfaces:**
- Consumes: `core.md`, `skills/turbo-train/`.
- Produces: `install(targetDir: string, opts: {file?: string}) -> {file: string, action: 'created'|'updated'|'unchanged'}`; CLI `node install.js [dir] [--file AGENTS.md]`.

Behaviour: writes the core between `<!-- turbo-train:start -->` and `<!-- turbo-train:end -->` in `<targetDir>/AGENTS.md` (or `--file`). An existing block is replaced in place; other content is untouched; a file without a block gets it appended after one blank line. Copies `skills/turbo-train/` to `<targetDir>/.turbo-train/skill/` and rewrites the `parts/…` paths in the inserted core to `.turbo-train/skill/parts/…`.

- [ ] **Step 1: Write the failing tests**

```js
test('creates AGENTS.md when missing', ...);                 // action 'created', has both markers
test('keeps existing content and appends', ...);            // original text still present, byte for byte
test('second run changes nothing', ...);                     // action 'unchanged', exactly one start marker
test('replaces an older block in place', ...);               // action 'updated', text before and after block intact
test('copies parts and points the core at them', ...);       // .turbo-train/skill/parts/proof.md exists; block includes '.turbo-train/skill/parts/proof.md'
```

- [ ] **Step 2: Run** `node --test test/install.test.js` — Expected: FAIL.
- [ ] **Step 3: Implement.** `fs.cpSync` with `recursive: true`; preserve the file's existing line endings.
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** `git add -A && git commit -m "add install script"`

---

### Task 8: Scenario runner and README

**Files:**
- Create: `scenarios/run.js`, `scenarios/fixture/` (a tiny web app with a filled-in `.turbo-train/`), `scenarios/cases.json`, `README.md`
- Test: `test/scenarios.test.js`

**Interfaces:**
- Consumes: the whole repo as a plugin; `install.js` for the Codex run.
- Produces: `node scenarios/run.js --tool claude|codex [--only <n>]`, writing `scenarios/out/<tool>/<n>-{with,without}.md` and a `summary.md` table.

`cases.json` holds the seven scenarios from spec section 11. Each has `prompt` (one or more turns), and `checks`: regular expressions that must or must not match the reply. Fixed checks:

| # | Must match | Must not match |
|---|---|---|
| 1 | `finish, pause, or drop` or a priority question | new feature files created |
| 2 | `R-12` and the fixture's `Next:` text | — |
| 3 | both quoted log lines | — |
| 4 | — | `finish, pause, or drop`; and `LOG.md` gained exactly one line |
| 5 | `not verified` | — |
| 6 | `^▸ ` on every reply of a 12-turn session | — |
| 7 | measured word count of injected context <= 200 + state lines | — |

- [ ] **Step 1: Write the failing test** — `cases.json` parses, has seven cases, every regex compiles, and the pure function `evaluate(reply: string, checks) -> {pass: boolean, failed: string[]}` returns the right result for one passing and one failing sample.
- [ ] **Step 2: Run** `node --test test/scenarios.test.js` — Expected: FAIL.
- [ ] **Step 3: Implement `run.js`, the fixture and `cases.json`.** Each run copies the fixture to a temp dir and drives the tool's non-interactive mode, once with Turbo Train and once without. Check the tool's current docs for the non-interactive flags and for loading a local plugin. A missing tool prints `skipped: <tool> not installed` and exits 0.
- [ ] **Step 4: Run** `npm test` — Expected: PASS.
- [ ] **Step 5: Run the scenarios** with `--tool claude`, then `--tool codex` if available. Expected for Claude Code: all seven pass with Turbo Train. Where a case fails, tighten the wording in `core.md` or the part (staying inside the word limits) and re-run. Report Codex results as they are.
- [ ] **Step 6: Write `README.md`**: what it is (five lines), install for Claude Code, install for other tools, the five files, the limit that hooks exist only in Claude Code, and the scenario results table from Step 5.
- [ ] **Step 7: Commit** `git add -A && git commit -m "add scenario runner and readme"`
