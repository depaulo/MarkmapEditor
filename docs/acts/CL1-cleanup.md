# ACT CL1 — Bug fixes, test slimming, repository and docs cleanup
Target version: 0.9.4 package · Status: IN PROGRESS

## Goal
Fix the two remaining bugs, make `npm run check` fast and reliable on Codespaces and
Termux, remove obsolete files, and switch the agent docs to AGENTS.md + STATE.md +
ACT files. No app behavior changes beyond the two fixes.

## Anchors (grep; STOP if missing)
- `grep -n "edge.style.display = show ? '' : 'none';" js/main.js`
- `grep -n "function syncSidebarConfigToComposerIfEmpty" js/report/report-composer.js`
- `grep -n "setPeriod(startInput.value, endInput.value);" js/report/report-composer.js`
- `grep -n '"e2e":' package.json`

## Steps
- [ ] 0. `git tag pre-cleanup && git push origin pre-cleanup` (everything removed below is
      recoverable from this tag).
- [ ] 1. Fix C1c (verified: the button stayed invisible because CSS #btnHtmlEdgeOpen has
      `display:none` and the code set `''`). In js/main.js replace
      `edge.style.display = show ? '' : 'none';` with
      `edge.style.display = show ? 'inline-flex' : 'none';`
- [ ] 2. Fix first-open preset (verified: Composer opens as "Custom" and mirrors Custom back
      to the Sidebar). In report-composer.js replace
      `setPeriod(startInput.value, endInput.value);` with
      `setPeriod(startInput.value, endInput.value, document.getElementById('reportPeriodPreset')?.value || 'custom');`
- [ ] 3. Browser helper: create scripts/lib/browser.cjs from the kit file; switch
      scripts/e2e-report-sidebar.cjs, e2e-c1-modes.cjs and e2e-visual.cjs to `openApp()`
      (same checks; only the launch/context/goto setup changes).
      In e2e-c1-modes.cjs, check e must CLICK #btnHtmlClose and #btnHtmlEdgeOpen
      (after close: edge visible; after edge click: pane visible) — this is the only
      check change allowed.
- [ ] 4. package.json scripts — replace the e2e/check entries with:
      "e2e": "npm run e2e:report && npm run e2e:c1",
      "check": "node --check sw.js && npm run validate:quick && npm run e2e"
      Remove "e2e:r1" and "e2e:sw". Keep "e2e:visual". Remove the mutation/package5/
      closure/projects/tasks/workspace/reports validate:* entries; keep validate:quick.
- [ ] 5. Delete obsolete test scripts (all are text-pattern validators for closed
      packages, Termux-only duplicates, or tests that pass without testing):
      scripts/e2e-r1-parked.cjs (exits 0 when the fixture has no project — false pass),
      scripts/e2e-sw.cjs (node --check sw.js covers the failure we had),
      scripts/report-composer-smoke.cjs, report-composer-acceptance.cjs,
      report-composer-static-test.cjs, report-composer-validators.cjs,
      act2a-checkpoint-harness.cjs, package3-device-workspace.cjs, project-device-acceptance.cjs,
      and every scripts/*-validators.cjs and scripts/*-mutation-controls.cjs, dom-shim.cjs,
      fixture-validator.cjs, dependency-cache-validators.cjs.
      KEEP: validate-aggregate.cjs, mutation-anchor-audit.cjs, release-parity.cjs,
      e2e-report-sidebar.cjs, e2e-c1-modes.cjs, e2e-visual.cjs, lib/browser.cjs.
      Then edit scripts/validate-aggregate.cjs so only the `quick` profile remains
      (remove the other profile arrays and MUTATION_PROFILES); `npm run validate:quick`
      must still pass.
- [ ] 6. Delete root clutter: PY, import/, fix-escape-final.cjs, fix-escape-simple.js,
      find-files-current.patch, r1a-new-agent-baseline.patch, cdp-smoke.cjs,
      mme-cdp-evidence/, tsconfig.json (and remove "typescript" from devDependencies).
      Remove "playwright-core" from dependencies only if scripts/lib/browser.cjs works
      with "playwright" alone on Codespaces (Termux uses its own copy).
      Add to .gitignore: mme-cdp-evidence/, .validation/.
- [ ] 7. Docs: copy from the kit: AGENTS.md (replace), docs/STATE.md, docs/WORKFLOW.md,
      append docs/ROADMAP_ADDITIONS.md to the end of docs/ROADMAP.md (then delete it),
      docs/ARCHITECTURE.md, docs/acts/TEMPLATE.md, docs/acts/CL1-cleanup.md.
      Replace .cline/rules/00-markmapeditor-entrypoint.md content with exactly:
      "Read AGENTS.md first and follow it. It points to docs/STATE.md and the active ACT."
- [ ] 8. Move to docs/archive/ with `git mv` (keep history): NEXT_CYCLE_PLAN.md,
      STATUS.md, TODO.md, VERIFY.md, VALIDATION_REPORT.txt, EXPANDED_VIEWS_HANDOFF.md,
      MarkmapEditor_Expanded_Views_Coder_Runbook.txt, project-state.json,
      docs/AI_DEVELOPMENT_WORKFLOW.md, docs/AI_DEVELOPMENT_ENVIRONMENT.md,
      docs/PRODUCT_PRINCIPLES.md, docs/work/, docs/validation/, docs/packages/,
      docs/ai-state/, docs/architecture/ (whole folder).
      Keep in place: README.md, docs/ROADMAP.md, docs/WORKSPACE_FORMAT.md, docs/decisions/.
      Add docs/archive/README.md: "Historical. Do not read unless an ACT points here."
- [ ] 9. Confidentiality: in docs/archive/architecture/report-mode-proposal.md and in the
      embedded self-test strings of js/workspace/workspace-parser.js and
      js/report/report-markdown-import.js, replace real customer names (Alibaba, ByteDance,
      Tencent, Wesco, Anixter) with Customer A/B/C. Do not change any non-test code.
- [ ] 10. README.md: 10 lines max — what the app is, how to run it, "agents: read AGENTS.md".
- [ ] 11. `npm run check` (must pass; paste last 15 lines) → commit in 3 commits:
      `fix(c1c,report): reopen button display; first-open preset`,
      `test: one browser helper; npm run check; remove obsolete validators`,
      `docs: AGENTS/STATE/WORKFLOW/ARCHITECTURE; archive old docs; remove root clutter`
      → push → update docs/STATE.md (CL1 done, next V2) → commit `docs: state after CL1` → push.

## Do not touch
App code other than steps 1, 2, 9; CSS; sw.js; version; release notes; untracked re/ and sys/.

## Owner check
1. Review → close viewer → ⟨/⟩ appears → click → viewer back. Work → no ⟨/⟩.
2. Sidebar "Last 7 days" → Configure → preset shows "Last 7 days" (not Custom).
3. Repository root shows only: AGENTS.md, README.md, index.html, sw.js, manifest, _headers,
   icon.svg, package.json(+lock), css/, js/, docs/, scripts/, tests/, .devcontainer/, .cline/.

## Report (agent fills)
