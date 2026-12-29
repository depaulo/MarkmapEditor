# ACT IMG — Add image (0.9.10)

Kit-applied. Cline applies, checks, commits. No design decisions.

- [ ] js/editor/image-assets.js (new) + css/img.css; loaded after editor-visibility.js; precached
- [ ] js/editor/add-image.js removed (never loaded since it left main.js — the button threw on click)
- [ ] Copy HTML keeps ./assets paths; Help "Images" text updated
- [ ] 0.9.10, release notes, e2e:img

## Parity with the old add-image.js (kept)
- Two sources: local picture and online picture.
- Online type test: http(s) + .png .jpg .jpeg .gif .webp .svg .avif; anything else refused with the reason.
- Name from the file name (- and _ → spaces), as before.

## Changed on purpose
- One window (tabs Local picture / Online picture) instead of browser prompts.
- Local file saved next to the note: assets/<YYYY-MM-DD-HHMM>-<slug>.<ext> (unique: -2, -3 before the extension).
- Paste and drop into the editor open the same window. Local types: PNG JPEG GIF WebP SVG AVIF BMP.
- data: links refused (no base64 in notes). Old ../assets/images links still display.

## Owner checks (real workspace, CodeMirror editor)
1. Add image → Local picture → choose a file → Insert → ![…](./assets/…) at the cursor; file in the note's assets/.
2. Paste a screenshot and drop a file into the editor → same window, preloaded.
3. Add image → Online picture → paste a page link (refused, reason shown) then a direct .png/.jpg link → inserted.
4. Read view, HTML Preview and the map show the local picture.
5. Standalone .md (no workspace): first local picture asks for the folder once. Log says 0.9.10.
