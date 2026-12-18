# ACT U3b — Welcome follow-ups (before Release 0.9.4)
Target version: 0.9.4 · Status: TODO

## Goal
Small fixes found while checking U3: Welcome could not be reopened, Welcome → Help lost
its "← Welcome" return, the startup decision ran twice, and Help still described the
old Editor/Journal/Slides selector.

## Steps
- [x] 1. `git status -sb` — clean, not ahead.
- [x] 2. From the repo root: `node ~/mme-094/apply-u3b.cjs` → `U3b apply: OK`
      (edits js/ui/topbar.js, js/ui/welcome.js, js/ui/help-content.js; copies this file).
- [x] 3. `node --check js/ui/topbar.js && node --check js/ui/welcome.js && node --check js/ui/help-content.js`
- [x] 4. `npm run check` (Termux: Chromium 9222 + server 8000 running; background + poll if the shell stops at 30 s).
- [x] 5. Commit `fix(u3b): reopen Welcome from ⋯, Help return, single startup decision, Help wording` → push.
- [x] 6. docs/STATE.md: Done ACTs += U3b (hash); replace the U3 Recent owner check with
      "U3b: ⋯ → Welcome reopens it; Recent lists and opens files; Welcome → Help shows ← Welcome";
      Active ACT → "none — waiting for owner checks, then Release 0.9.4". Commit `docs: state after U3b` → push.

## Do not touch
Other files, APP_VERSION, release notes, release.js.

## Owner check
1. ⋯ → Welcome opens it. After opening a file, Recent lists it and opens it.
2. Welcome → Help → "← Welcome" returns to Welcome.
3. Logs after reload: one "Welcome: startup decision" line.

## Report (agent fills)
Files · changes · check output (last 15 lines) · commit · `git status -sb` · findings
