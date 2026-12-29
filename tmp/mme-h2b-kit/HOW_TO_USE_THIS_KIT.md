# Kit H2b — H2 owner-check fixes (stays 0.9.8)

Apply AFTER kit H2 (committed or not). No version bump: H2 is not accepted yet.
- Notes / Knowledge / Archive: line 2 never wraps; the file name shortens with …, the date stays.
- Report Reader: Back to Composer and Save look like the other Back buttons and turn accent on hover.
- `e2e:h2` gains a check (narrow sidebar + long file names + dates). Planner test:
  it FAILS without H2b (rows 54px) and PASSES with it (39px).
- The patcher refuses to run twice and writes nothing if any anchor is missing.

Dev note: same APP_VERSION as H2, so reload with DevTools → Application →
Service workers → "Update on reload" to see the CSS change.
