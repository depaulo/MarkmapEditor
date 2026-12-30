# ACT UI-A1b — Editor/sidebar fixes (0.9.14)

Owner feedback on 0.9.13. Display/navigation only, plus one save-matching fix.

- Tool row: H ▾ / More ▾ menus open on top (never clipped); the row wraps instead of hiding buttons; Esc closes a menu.
- Find: second click closes search; the search × is always visible (Esc also closes).
- Sidebar: a quiet line above the file name — `Standalone file` / `Workspace · <name>` / `Outside workspace · <name>`; buttons New · Open file · Open workspace.
- ⤢ in Current Document (and "Open in…" on a ⋯ card) opens Task Board / Projects filtered to the current file; the Workspace buttons open everything.
- Save: empty template tasks (`- [ ]` with no text) are ignored by the save matcher, so filling one in becomes a new task (gets `opened=`) instead of "ambiguous". ⋯ chip shows "opened dd/mm".

Steps
- [x] 1 patcher --check, apply, delete patcher
- [x] 2 npm run check — all PASS (incl. e2e:uia1b)
- [x] 3 commit feat(uia1b) + push
- [x] 4 STATE.md + docs commit

Owner checks
- Today note: type a task into the empty `- [ ]`, Save → the line gets a ⋯ "opened" chip. Narrow editor: all tool buttons visible, H ▾/More ▾ work; Find opens/closes.
- Sidebar shows Standalone/Workspace/Outside; ⤢ Tasks/Projects open filtered to the file; the Workspace panel buttons open all.
