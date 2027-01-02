// @ts-nocheck
// UI-B2 — Read and the HTML Preview behave as ONE document surface.
//
// Rule: the same document is never shown twice.
//   - Showing the HTML Preview while the Read view is on  → the app goes back to Edit first.
//   - Entering Read while the HTML Preview is open        → the Preview is hidden for as long as
//     Read is on, and comes back when you return to Edit (only if Read hid it: a Preview you
//     closed yourself stays closed). The editor pane is shown if a layout had hidden it.
// Everything else (rendering, decorations, links, copy/export, scroll sync) is shared code.
(function () {
  'use strict';
  if (globalThis.MME_DOC_SURFACES) return;
  const $ = (id) => document.getElementById(id);
  let restorePreview = false;   // Read hid the Preview: bring it back on return to Edit
  let leaving = null;           // in-flight Read → Edit transition started for the Preview

  const mode = () => { try { return typeof getDocumentMode === 'function' ? getDocumentMode() : 'edit'; } catch { return 'edit'; } };
  const previewOpen = () => { try { return typeof isHtmlPreviewOpen === 'function' && isHtmlPreviewOpen(); } catch { return false; } };
  const refreshTopbar = () => { try { globalThis.MME_TOPBAR?.refresh?.(); } catch {} };
  const log = (m) => { try { globalThis.log?.('Surfaces: ' + m); } catch {} };

  // Called by switchToRead before the Read view is shown.
  function beforeRead() {
    restorePreview = false;
    try {
      if (previewOpen() && typeof hideHtmlPreview === 'function') {
        hideHtmlPreview();
        restorePreview = !previewOpen();
        log('Preview hidden while Read is on (restore=' + restorePreview + ')');
      }
      const V = globalThis.MME_VIEW_LAYOUT;
      if (V && typeof V.isPaneVisible === 'function' && !V.isPaneVisible('editor') && typeof V.showPane === 'function') {
        V.showPane('editor'); // Read lives in the editor pane: a layout that hid it would leave Read invisible
      }
    } catch (e) { log('beforeRead failed: ' + (e?.message || e)); }
    refreshTopbar();
  }

  // Called by switchToEdit after the editor is back.
  function afterEdit(line) {
    if (restorePreview) {
      restorePreview = false;
      try {
        if (!previewOpen() && typeof showHtmlPreview === 'function') {
          const shown = showHtmlPreview();
          log('Preview restored');
          // Showing the Preview narrows the editor and re-wraps its lines: put both panes back on the
          // line the reader was on, once the layout has settled.
          Promise.resolve(shown).then(() => {
            const S = globalThis.MME_DOC_SYNC;
            if (!S || line == null) return;
            requestAnimationFrame(() => requestAnimationFrame(() => {
              try { S.apply('editor', line); setTimeout(() => { try { S.syncAll('editor', 'preview restored'); } catch {} }, 80); } catch {}
            }));
          });
        }
      } catch (e) { log('restore failed: ' + (e?.message || e)); }
    }
    refreshTopbar();
  }

  // Called by showHtmlPreview: returns a promise while a Read → Edit switch is needed, else null.
  function leaveReadForPreview() {
    if (mode() !== 'read') return leaving;
    restorePreview = false;     // the Preview is being opened on purpose: nothing to restore
    if (!leaving) {
      log('Read → Edit because the Preview is being shown');
      leaving = Promise.resolve(typeof applyDocumentMode === 'function' ? applyDocumentMode('edit') : null)
        .catch((e) => { log('leave failed: ' + (e?.message || e)); })
        .finally(() => { leaving = null; refreshTopbar(); });
    }
    return leaving;
  }

  globalThis.MME_DOC_SURFACES = Object.freeze({
    beforeRead, afterEdit, leaveReadForPreview,
    ids: Object.freeze({ read: 'documentReadSurface', preview: 'htmlPane' }),
    isRestorePending: () => restorePreview,
  });
})();
