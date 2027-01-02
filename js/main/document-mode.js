// @ts-nocheck
// Edit/Read document mode surfaces
// H3 — moved verbatim from js/main.js (function declarations only; no top-level code).
// Loaded by js/app/script-loader.js right before js/main.js; all names stay global.

function getDocumentMode() {
  return documentMode;
}

// ACT 5D.1 — mode-aware presentation helper for the two Editor overlay
// containers. Exact IDs only; no broad selectors; no button listeners.
// Read hides both; Edit restores them. The mutation panel remains owned by
// the existing pencil toggle (setOpen) — this helper never reopens it.
function renderDocumentModeTools() {
  const isRead = getDocumentMode() === 'read';

  const mutationPanel = document.getElementById('editorOverlayToolsPanel');
  const editorControls = document.getElementById('editorOverlayControls');
  const editToggle = document.getElementById('editorBtnEditToggle');

  if (mutationPanel instanceof HTMLElement) {
    if (isRead) {
      // Read mode: hide the tools panel.
      mutationPanel.hidden = true;
      mutationPanel.setAttribute('aria-hidden', 'true');
    } else {
      // Edit mode: restore the user's remembered expanded/collapsed state
      // via the canonical overlay owner (setOpen). Do not force open.
      if (typeof setEditorOverlayOpen === 'function') {
        setEditorOverlayOpen(workspaceEditorOverlayExpanded);
      } else {
        mutationPanel.hidden = !workspaceEditorOverlayExpanded;
        mutationPanel.setAttribute('aria-hidden', workspaceEditorOverlayExpanded ? 'false' : 'true');
      }
    }
  }

  if (editorControls instanceof HTMLElement) {
    editorControls.hidden = isRead;
    editorControls.setAttribute('aria-hidden', isRead ? 'true' : 'false');
  }

  globalThis.MME_READ_BAR?.sync?.(); // UI-B2: Top · Fullscreen · More ▾ belong to Read

  if (editToggle instanceof HTMLElement) {
    editToggle.hidden = isRead;
    editToggle.setAttribute('aria-hidden', isRead ? 'true' : 'false');

    editToggle.disabled = isRead;
  }
}

// ACT 5D.1 — surface-scoped heading permalink navigation.
// Resolves the clicked anchor's target within the same rendered surface only;
// never falls back to a global document lookup (Read and HTML Preview may
// contain identical heading IDs simultaneously). Binds once per persistent
// surface; innerHTML replacement does not remove the listener.
function wireRenderedHeadingAnchors(surface) {
  if (
    !(surface instanceof HTMLElement) ||
    surface.__headingAnchorsBound
  ) {
    return false;
  }

  surface.addEventListener(
    'click',
    (event) => {
      const anchor =
        event.target?.closest?.('a.renderedHeadingAnchor');

      if (
        !(anchor instanceof HTMLAnchorElement) ||
        !surface.contains(anchor)
      ) {
        return;
      }

      const href =
        String(
          anchor.getAttribute('href') ||
          ''
        );

      if (
        !href.startsWith('#') ||
        href.length <= 1
      ) {
        return;
      }

      let headingId =
        href.slice(1);

      try {
        headingId =
          decodeURIComponent(
            headingId
          );
      } catch {}

      const heading =
        surface.querySelector(
          `#${CSS.escape(headingId)}`
        );

      if (!(heading instanceof HTMLElement)) {
        return;
      }

      event.preventDefault();

      const surfaceRect =
        surface.getBoundingClientRect();

      const headingRect =
        heading.getBoundingClientRect();

      const nextScrollTop =
        surface.scrollTop +
        headingRect.top -
        surfaceRect.top -
        8;

      surface.scrollTo({
        top: Math.max(
          0,
          nextScrollTop
        ),
        behavior: 'smooth',
      });

      try {
        history.replaceState(
          null,
          '',
          `#${encodeURIComponent(
            headingId
          )}`
        );
      } catch {}
    }
  );

  surface.__headingAnchorsBound = true;

  return true;
}

function getDocumentEditSurfaceElement() {
  const editorHost =
    document.getElementById('editor');

  if (!(editorHost instanceof HTMLElement)) {
    return null;
  }

  const runtime =
    globalThis.__cm ||
    globalThis.MME_EDITOR?.view?.dom ||
    null;

  if (
    runtime &&
    typeof runtime.getWrapperElement ===
      'function'
  ) {
    const wrapper =
      runtime.getWrapperElement();

    if (
      wrapper instanceof HTMLElement &&
      editorHost.contains(wrapper)
    ) {
      return wrapper;
    }
  }

  const editorView =
    runtime?.view ||
    runtime;

  if (
    editorView?.dom instanceof HTMLElement &&
    editorHost.contains(editorView.dom)
  ) {
    return editorView.dom;
  }

  const cm6Wrapper =
    editorHost.querySelector(
      '.cm-editor'
    );

  if (cm6Wrapper instanceof HTMLElement) {
    return cm6Wrapper;
  }

  const cm5Wrapper =
    editorHost.querySelector(
      '.CodeMirror'
    );

  if (cm5Wrapper instanceof HTMLElement) {
    return cm5Wrapper;
  }

  return null;
}

function setDocumentEditSurfaceVisible(
  visible
) {
  const editSurface =
    getDocumentEditSurfaceElement();

  if (!editSurface) {
    throw new Error(
      'CodeMirror wrapper unavailable'
    );
  }

  editSurface.hidden = !visible;

  editSurface.style.display =
    visible ? '' : 'none';

  editSurface.setAttribute(
    'aria-hidden',
    visible ? 'false' : 'true'
  );

  if (visible) {
    const runtime =
      globalThis.__cm ||
      globalThis.MME_EDITOR?.view;

    if (
      runtime &&
      typeof runtime.requestMeasure === 'function'
    ) {
      requestAnimationFrame(() => {
        runtime.requestMeasure();
      });
    } else if (
      visible &&
      globalThis.__cm &&
      typeof globalThis.__cm.refresh ===
        'function'
    ) {
      requestAnimationFrame(() => {
        globalThis.__cm.refresh();
      });
    }
  }

  return editSurface;
}

function getEditorView() {
  return globalThis.__cm || null;
}

function captureDocumentEditorState() {
  const view = getEditorView();
  if (!view || !view.state) return false;

  try {
    const selection = view.state.selection?.main;
    if (!selection) return false;

    const anchor = selection.anchor;
    const head = selection.head;
    const scrollDOM = view.scrollDOM;
    const scrollTop = scrollDOM ? scrollDOM.scrollTop : 0;

    if (
      !Number.isFinite(anchor) ||
      !Number.isFinite(head) ||
      !Number.isFinite(scrollTop) ||
      scrollTop < 0
    ) {
      return false;
    }

    documentModeEditorState.anchor = anchor;
    documentModeEditorState.head = head;
    documentModeEditorState.scrollTop = scrollTop;

    return true;
  } catch {
    log?.('Document: failed to capture editor state');
    return false;
  }
}

async function restoreDocumentEditorState() {
  const view = getEditorView();
  if (!view || !view.state) return false;

  try {
    const docLength = view.state.doc.length;
    const anchor = Math.max(0, Math.min(documentModeEditorState.anchor ?? 0, docLength));
    const head = Math.max(0, Math.min(documentModeEditorState.head ?? 0, docLength));

    view.dispatch({
      selection: { anchor, head },
    });

    view.focus();

    if (view.scrollDOM && Number.isFinite(documentModeEditorState.scrollTop)) {
      view.scrollDOM.scrollTop = documentModeEditorState.scrollTop;
    }

    if (typeof view.requestMeasure === 'function') {
      requestAnimationFrame(() => {
        try {
          view.requestMeasure();
        } catch {}
      });
    }

    return true;
  } catch {
    log?.('Document: failed to restore editor state');
    return false;
  }
}

function ensureDocumentReadSurface() {
  const editorHost =
    document.getElementById('editor');

  if (!(editorHost instanceof HTMLElement)) {
    throw new Error(
      'Editor host #editor unavailable'
    );
  }

  let surface =
    document.getElementById(
      'documentReadSurface'
    );

  if (surface) {
    if (!(surface instanceof HTMLElement)) {
      throw new Error(
        'Read Surface is not an HTMLElement'
      );
    }

    if (surface.parentElement !== editorHost) {
      throw new Error(
        'Read Surface has incorrect parent'
      );
    }

    return surface;
  }

  surface =
    document.createElement('div');

  surface.id = 'documentReadSurface';
  surface.className = 'documentReadSurface';
  surface.hidden = true;

  surface.setAttribute(
    'aria-hidden',
    'true'
  );

  surface.setAttribute(
    'aria-label',
    'Rendered document'
  );

  editorHost.appendChild(surface);

  return surface;
}

async function renderDocumentReadSurface(surface) {
  if (!(surface instanceof HTMLElement)) {
    throw new Error(
      'Read Surface element unavailable'
    );
  }

  const markdown =
    String(md?.value ?? '');

  const rendered =
    await renderHtmlWithShiki(markdown);

  if (typeof rendered !== 'string') {
    throw new Error(
      'Markdown renderer did not return HTML'
    );
  }

  mmeApplyRendered(surface, rendered, markdown);

  return surface;
}

// ACT 5C — align Read Surface to Editor's logical reading position on Read entry.
// Tries source-line/heading mapping first, falls back to the existing ScrollSync
// normalized-ratio mapping (_getScrollRatio/_setScrollRatio). Initial alignment only:
// no listener installed, no Editor/HTML Preview scroll change, no documentMode change.
function alignDocumentReadSurface(readSurface, readingPosition) {
  if (!(readSurface instanceof HTMLElement)) {
    return false;
  }

  const ratio = Math.max(
    0,
    Math.min(1, Number(readingPosition) || 0)
  );
  let applied = false;
  let method = 'normalized-ratio';

  // Priority 1 & 2: source-line / heading mapping — map Editor line to the nearest
  // heading, then scroll the Read Surface to that heading's rendered position.
  try {
    buildMdHeadingIndex();
    if (__mdHeadings.length && __mdTotalLines > 1) {
      const editorLine = Math.max(
        0,
        Math.min(
          __mdTotalLines - 1,
          Math.round(ratio * (__mdTotalLines - 1))
        )
      );

      let targetHeading = null;
      for (let i = __mdHeadings.length - 1; i >= 0; i--) {
        if (__mdHeadings[i].lineNo <= editorLine) {
          targetHeading = __mdHeadings[i];
          break;
        }
      }

      if (targetHeading) {
        const headingText = targetHeading.raw || targetHeading.norm || '';
        if (headingText) {
          const headingId = slugifyHeading(headingText);
          const headingEl = readSurface.querySelector('#' + headingId);
          if (headingEl instanceof HTMLElement) {
            readSurface.scrollTop = headingEl.offsetTop || 0;
            applied = true;
            method = 'heading';
          }
        }
      }
    }
  } catch {}

  // Priority 3: existing ScrollSync normalized mapping.
  if (!applied) {
    _setScrollRatio(readSurface, ratio);
    applied = true;
  }

  if (!applied) {
    log?.('Document: failed to align Read Surface');
  }

  return applied;
}

async function switchToRead() {
  if (documentMode === 'read') {
    return true;
  }

  let readSurface = null;
  let readSurfaceShown = false;
  let editSurfaceHidden = false;
  let readingPosition = 0;

  try {
    // UI-B2: remember the SOURCE LINE first — hiding the Preview widens the editor and re-wraps its lines.
    const readStartLine = globalThis.MME_DOC_SYNC?.capture?.('editor');
    globalThis.MME_DOC_SURFACES?.beforeRead?.(); // the HTML Preview steps aside while Read is on
    readSurface = ensureDocumentReadSurface();
    globalThis.MME_DOC_SYNC?.wire?.(); // UI-A4: the Read surface is created on first use; attach its scroll listener now

    // ACT 5C — capture editor state before render/hide so the restored
    // selection and scroll reflect the live editor at command time.
    captureDocumentEditorState();

    await renderDocumentReadSurface(readSurface);

    const editSurface = getDocumentEditSurfaceElement();

    if (!(editSurface instanceof HTMLElement)) {
      throw new Error('CodeMirror wrapper unavailable');
    }

    // ACT 5D.1 — bind heading-link navigation to the Read Surface once per
    // persistent surface; innerHTML replacement does not remove the listener.
    wireRenderedHeadingAnchors(readSurface);

    // ACT 5C — capture logical reading position from visible Editor scroller
    // (transition-local value; not stored in ModeSession, does not overwrite
    //  Editor restoration scrollTop in documentModeEditorState).
    const cmScroller = document.querySelector('#cmHost .cm-scroller');
    if (cmScroller instanceof HTMLElement) {
      readingPosition = _getScrollRatio(cmScroller);
    }
    readSurface.hidden = false;

    readSurface.setAttribute('aria-hidden', 'false');

    readSurfaceShown = true;

    setDocumentEditSurfaceVisible(false);

    editSurfaceHidden = true;

    // ACT 5C — align Read Surface after rendered layout is measurable.
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        if (readStartLine != null && readSurface.getAttribute('data-src-map') && readSurface.getAttribute('data-src-map') !== 'none') {
          globalThis.MME_DOC_SYNC.apply('read', readStartLine);
        } else {
          alignDocumentReadSurface(readSurface, readingPosition);
        }
      });
    });

    documentMode = 'read';

    renderWorkspaceDocumentModeControl?.();

    // ACT 5D.1 — hide Editor overlay controls in Read; keep Current Document owner
    // the single source for Edit and Read command ownership.
    renderDocumentModeTools();

    return true;
  } catch (error) {
    if (readSurfaceShown && readSurface instanceof HTMLElement) {
      readSurface.hidden = true;
      readSurface.setAttribute('aria-hidden', 'true');
    }

    if (editSurfaceHidden) {
      try {
        setDocumentEditSurfaceVisible(true);
      } catch {}
    }

    documentMode = 'edit';

    renderWorkspaceDocumentModeControl?.();
    globalThis.MME_DOC_SURFACES?.afterEdit?.(); // UI-B2: give the Preview back if Read had hidden it

    throw error;
  }
}

async function switchToEdit() {
  if (documentMode === 'edit') {
    return true;
  }
  const readSurface =
    document.getElementById('documentReadSurface');

  if (
    readSurface &&
    !(readSurface instanceof HTMLElement)
  ) {
    throw new Error('Read Surface is invalid');
  }

  const editSurface = getDocumentEditSurfaceElement();

  if (!(editSurface instanceof HTMLElement)) {
    throw new Error('CodeMirror wrapper unavailable');
  }
  // ACT 5C — capture the current Read Surface logical scroll ratio before it
  // is hidden. This is the transition-local Read → Edit position and is
  // applied to the visible CodeMirror scroller after layout; it is never
  // persisted and belongs only to the current active file + transition.
  const readRatio =
    readSurface instanceof HTMLElement
      ? _getScrollRatio(readSurface)
      : null;
  // UI-A4: the SOURCE LINE at the top of the Read view (captured while it is visible).
  const readLine =
    readSurface instanceof HTMLElement ? globalThis.MME_DOC_SYNC?.capture?.('read') : null;

  if (readSurface) {
    readSurface.hidden = true;

    readSurface.setAttribute('aria-hidden', 'true');
  }
  setDocumentEditSurfaceVisible(true);

  // ACT 5C — await one bounded, measurable browser layout boundary before
  // restoring editor state. The Editor scroller only becomes measurable once
  // CodeMirror is visible; restoring scrollTop before layout would use stale
  // geometry and drop the reading position.
  await new Promise((resolve) => {
    requestAnimationFrame(() => {
      requestAnimationFrame(resolve);
    });
  });

  // ACT 5C — restore editor state after CodeMirror is visible
  restoreDocumentEditorState();

  // ACT 5C — apply the captured Read ratio to the visible CodeMirror scroller
  // AFTER restoreDocumentEditorState() so the Read → Edit position reflects the
  // current Read scroll rather than the stale Edit scrollTop. Guarded to 0–1;
  // skipped when there was no Read Surface (first boot), preserving the restored
  // Edit scrollTop instead of zeroing it.
  if (readLine != null && globalThis.MME_DOC_SYNC) {
    globalThis.MME_DOC_SYNC.apply('editor', readLine);
  } else if (readRatio !== null) {
    const cmScroller = document.querySelector('#cmHost .cm-scroller');

    if (cmScroller instanceof HTMLElement) {
      const safeRatio =
        Math.max(0, Math.min(1, Number(readRatio) || 0));

      _setScrollRatio(cmScroller, safeRatio);
    }
  }

  documentMode = 'edit';

  renderWorkspaceDocumentModeControl?.();

  // ACT 5D.1 - restore Editor overlay controls in Edit; pencil reopens mutation panel
  renderDocumentModeTools();

  // UI-B2: bring the HTML Preview back if Read had hidden it (it syncs to the editor line on show).
  globalThis.MME_DOC_SURFACES?.afterEdit?.(readLine);

  return true;
}

function enqueueDocumentModeTransition(mode) {
  const step = documentModeTransitionChain
    .catch(() => {})
    .then(() => (mode === 'read' ? switchToRead() : switchToEdit()));
  documentModeTransitionChain = step.catch(() => {});
  return step;
}

async function applyDocumentMode(mode) {
  if (mode === 'read') {
    return enqueueDocumentModeTransition('read');
  }

  if (mode === 'edit') {
    return enqueueDocumentModeTransition('edit');
  }

  throw new Error(
    `Unsupported document mode: ${mode}`
  );
}

async function synchronizeDocumentModeSurface() {
  if (documentMode !== 'read') {
    return false;
  }

  const readSurface = ensureDocumentReadSurface();

  await renderDocumentReadSurface(readSurface);

  // ACT 5C — reset Read position to top for newly activated document (file switch).
  // Does not reset on Current Document rerender, Index rebuild, collapse/expand,
  // or opening the already active file (those paths do not reach this function).
  readSurface.scrollTop = 0;

  readSurface.hidden = false;

  readSurface.setAttribute('aria-hidden', 'false');

  setDocumentEditSurfaceVisible(false);

  renderWorkspaceDocumentModeControl?.();
  return true;
}
