ACT H2b — H2 owner-check fixes. Kit-applied: no other changes.

1. H2 must already be applied (css/h2-cleanup.css exists). `git status -sb`: clean, or only H2 changes if H2 is not committed yet.
2. From the repo root: `node /tmp/mme-h2b-kit/apply-h2b.cjs` → must print `H2b applied: 3 edits in 3 files + 0 new files.`
   If it prints `H2b NOT APPLIED`, STOP and paste the output.
3. `npm run check` — everything must PASS (incl. the new `h2b notes` line in e2e:h2). On any FAIL: STOP, do not commit, paste the lines.
4. Commit: `fix(h2b): notes stay on 2 lines; Report Reader buttons use the accent on hover`
5. docs/STATE.md: Done ACTs += `H2b — H2 owner-check fixes (commit <hash>)`; Owner checks += 
   "H2b: long note file names shorten with … (date visible); Back to Composer/Save turn accent on hover".
   Commit `docs: state after H2b`, push.
6. Report: last 15 lines of `npm run check`, hashes, `git status -sb`.
