# ACT U3 — Welcome + starter document
Target version: 0.9.4 · Status: TODO

## Goal
Replace the Welcome mode cards with one short card (Open workspace · New document ·
Open file, feature tiles on first use, then Recent files) and replace the long
starter document with a 15-line starter that new documents open as `untitled.md`.

## Anchors (apply-u3.cjs checks all of them; it writes nothing if one is missing)
- index.html: `<div id="welcomeOverlay"` … `<!-- Update Ready card`
- index.html: `<textarea id="md">` … `</textarea`
- index.html: `<link rel="stylesheet" href="./css/polish.css" />`
- js/core/context.js: `defaultFileName: 'journal-workspace.md',` and ``defaultMarkdown: `# Journal Workspace``
- sw.js: `'./css/polish.css',`
- scripts/e2e-c1-modes.cjs: check f (mode-editor / mode-slides / mode-journal cards)

## Steps
- [ ] 1. `git status -sb` — must be clean and not ahead. If ahead, `git push origin development` first.
- [ ] 2. From the repo root: `node ~/mme-u3/apply-u3.cjs` → must print `U3 apply: OK`.
      It copies js/ui/welcome.js, css/welcome.css, this file, and edits index.html,
      js/core/context.js, sw.js (precache line only), scripts/e2e-c1-modes.cjs (check f).
- [ ] 3. `node --check js/ui/welcome.js && node --check js/core/context.js && node --check sw.js && node --check scripts/e2e-c1-modes.cjs`
- [ ] 4. `npm run check` (Termux: Chromium on 9222 and the server on 8000 already running;
      if the shell stops at 30 s run `npm run check > /tmp/u3.txt 2>&1 &` and poll with `sleep 20; tail -20 /tmp/u3.txt`).
- [ ] 5. Commit `feat(u3): one-card Welcome and short starter document` → push.
- [ ] 6. docs/STATE.md: Active ACT → `FX1 — Read view refresh`; move U3 to done; add the owner checks below. Commit `docs: state after U3` → push.

## Do not touch
Anything else; APP_VERSION; release notes; Help content (Help/Welcome wording is the 0.9.4 release ACT).

## Owner check (by hand)
1. Reload: the new Welcome appears once. Open workspace / New document / Open file each close it and run.
2. New document opens the 15-line starter as `untitled.md`; Map shows its headings as branches.
3. After opening a file, reopen Welcome (Help → ← Welcome): Recent lists it and opens it. "Show at startup" is remembered.

## Report (agent fills)
Files · changes · check output (last 15 lines) · commit · `git status -sb` · findings
