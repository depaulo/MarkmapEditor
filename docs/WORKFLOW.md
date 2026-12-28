# Workflow — how to work on MarkmapEditor

## Environments
- **Codespaces (primary).** Server: `python3 -m http.server 8000 --bind 127.0.0.1 &`
  First time: `npm install && npx playwright install --with-deps chromium`.
- **S22 Termux (secondary).** Start Chromium with CDP, then the server:
  `chromium --headless --new --remote-debugging-port=9222 --no-sandbox --disable-gpu --disable-dev-shm-usage --remote-debugging-address=127.0.0.1 &`
  `python3 -m http.server 8000 --bind 127.0.0.1 &`
  The same `npm run check` works (scripts/lib/browser.cjs connects over CDP on Termux).

## Checks (the only ones per ACT)
`npm run check` = `node --check` on sw.js + all js + quick validators + 2 browser smoke
tests (`e2e:report`, `e2e:c1`) on the read-only fixture `?mme-fixture=projects-review`.
Takes under a minute. `npm run e2e:visual` = screenshots light/dark × wide/narrow into
`.validation/evidence/visual/`; run only in visual ACTs.
Behavior is checked by the owner by hand (ACT "Owner check" lines).
Owner-only always: real workspace folder, real Save, Archive/Restore, service-worker update.

## ACT lifecycle
1. Owner/planner writes `docs/acts/<id>.md` from `docs/acts/TEMPLATE.md` and sets it
   active in STATE.md.
2. Agent: read AGENTS.md → STATE.md → ACT; confirm anchors; implement; tick checkboxes
   in the ACT file as you go (so a new agent can resume).
3. `npm run check` → commit (`<type>(<area>): <what>`) → push → tag `accepted/<id>`
   only after owner approval → STATE.md updated.
4. Bugs found later go to a new small ACT, not into a closed one.

## Commits and tags

## Dev cache rule (sw.js APP_VERSION)
- sw.js serves local files cache-first, so every code ACT must change APP_VERSION.
  Otherwise browsers keep the old files.
- Set APP_VERSION = \`'markmap-journal-pwa-0.9.6-dev-<act>'\` (e.g. \`0.9.6-dev-c1\`).
- From now on, every code ACT bumps the \`-dev-<act>\` suffix.
- The release ACT sets the final release name (no \`-dev-\` suffix).
- No release notes needed for dev bumps.
- Types: feat, fix, test, docs, chore, release. One concern per commit.
- Tags: `accepted/<act-id>` (owner approved), `v<x.y.z>` (release).
- "What changed since it worked?" → `git diff accepted/<id>..HEAD` or `git bisect`.

## Release closure (release ACT only)
1. js/ui/release-notes-content.js: new top entry (English, short, one usage example).
2. js/ui/help-content.js: update affected topics.
3. sw.js APP_VERSION and js/release/release.js productVersion/cacheIdentity — same value.
4. `npm run check`; commit `release: x.y.z …`; tags `v<x.y.z>` + `accepted/<x.y.z>`.
5. Owner: open the app normally on laptop + S22 → update card → notes shown once.

## Planner/agent split (to save time and tokens)
- Bugs: the planner gives an exact patch or exact edits; the agent applies + checks.
- Features: the planner gives anchors, steps and owner checks; the agent implements.
- A cheaper model may apply patches; diagnosis and design use a stronger model.
