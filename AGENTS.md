# MarkmapEditor — Agent entry point

Read these three files at the start of EVERY session, in this order, and nothing else
unless the active ACT asks for it:

1. `AGENTS.md` (this file) — rules
2. `docs/STATE.md` — where the project is right now, the active ACT, the next ACTs
3. The active ACT file named in STATE.md (`docs/acts/<id>.md`)

Look things up only when needed: `docs/ARCHITECTURE.md` (module map, owners, contracts),
`docs/WORKFLOW.md` (how to run, test, release), `docs/ROADMAP.md` (future work — never
implement anything from it unless STATE.md makes it the active ACT).

## Hard rules
1. One ACT at a time. Do only what the active ACT file says. New ideas or bugs you find
   go into STATE.md → "Found during work"; do not fix them now.
2. Before editing: `git status -sb`. Preserve uncommitted work you did not create — ask.
3. Find the code by grep (anchors in the ACT). If an anchor is missing, STOP and report.
4. Git: one command at a time. Never amend, rebase, reset, force-push or delete tags.
5. Done means: `npm run check` passes → commit → push → update STATE.md → report.
   Never report a test you did not run. Static checks are not browser results.
6. Do not write new automated tests unless the ACT asks. The owner checks behavior
   by hand using the "Owner check" lines in the ACT.
7. Never bump the version, edit release notes or sw.js APP_VERSION outside a release ACT.
8. Stop only when `npm run check` fails, an anchor is missing, or a decision is needed.
   Otherwise continue to the end of the ACT without asking "continue?".

## Handoff (end of every session, even if unfinished)
Update `docs/STATE.md`: active ACT, checkbox progress in the ACT file, last commit,
what is half-done, the exact next step. A new agent must be able to continue from
STATE.md + the ACT file alone.

## Report format
Files changed · what changed (1 line each) · `npm run check` output (last 15 lines) ·
commit hash · `git status -sb` · anything for "Found during work".
