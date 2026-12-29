// @ts-nocheck
// Concepts, note metadata (pin/knowledge/archive), Notes/Knowledge/Archive panels
// H3 — moved verbatim from js/main.js (function declarations only; no top-level code).
// Loaded by js/app/script-loader.js right before js/main.js; all names stay global.

// ================================
// Concept helpers (Stage 7.5F)
// ================================
function normalizeConceptFileName(input) {
  let name = String(input || '').trim();

  if (!name) return '';

  name = name
    .replace(/[\\/:*?"<>|]/g, '-')
    .replace(/\s+/g, ' ')
    .trim();

  if (!name.toLowerCase().endsWith('.md')) {
    name += '.md';
  }

  return name;
}

function createConceptStarterMarkdown(fileName) {
  const title = String(fileName || 'New Concept')
    .replace(/\.md$/i, '')
    .trim();

  return `---
type: concept
tags: []
---

# ${title}

## Notes

## Tasks

## Projects
`;
}

// This will be inserted after line 2917 (after the closing brace of createConceptStarterMarkdown)

// ================================
// PART B — Journal display helpers
// ================================

function getParsedJournalForFile(file) {
  if (!file?.path || !WORKSPACE_INDEX_STATE?.ready) {
    return null;
  }

  return WORKSPACE_INDEX_STATE.byPath?.get(file.path) || null;
}

function getJournalDisplayTitle(file) {
  const parsed = getParsedJournalForFile(file);

  if (parsed?.title) {
    return parsed.title;
  }

  return file?.name || file?.path || 'Untitled journal';
}

function getJournalDisplayDate(file) {
  const parsed = getParsedJournalForFile(file);

  if (parsed?.date) {
    return parsed.date;
  }

  const match = String(file?.name || file?.path || '').match(/\d{4}-\d{2}-\d{2}/);

  return match ? match[0] : '';
}

// ================================
// PART C — Journal Timeline Renderer
// ================================

function getJournalMonthGroupLabel(dateIso) {
  const value = String(dateIso || '').trim();

  const match = value.match(/^(\d{4})-(\d{2})-\d{2}$/);

  if (!match) return 'Undated';

  const year = match[1];
  const month = Number(match[2]);

  const monthNames = [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
  ];

  return `${monthNames[month - 1] || 'Unknown'} ${year}`;
}

function isManagedNoteMetadataKey(key) {
  return NOTE_METADATA_MANAGED_KEYS.includes(String(key || '').trim().toLowerCase());
}

// The closing delimiter is the first line after the opening one that is exactly
// `---` (trailing whitespace tolerated). It is found by scanning lines rather
// than by matching from the start of the remaining text, because the remaining
// text begins with the frontmatter CONTENT, not with the delimiter.
function findNoteFrontmatterClose(rest) {
  const lines = rest.split('\n');

  for (let i = 0; i < lines.length; i += 1) {
    if (/^---[ \t]*\r?$/.test(lines[i])) {
      return { index: i, lineEnd: i + 1 };
    }
  }

  return null;
}

/**
 * Patch managed Boolean frontmatter flags in a Markdown document.
 *
 * Contract:
 *   true  -> the key is present with exactly `true`
 *   false -> the managed key is REMOVED (absence is the "off" state, which is
 *            also what the ACT 1C reader already treats as false)
 *
 * @param {string} text
 * @param {Record<string, boolean>} flags - only managed keys are honoured
 * @returns {{ok: boolean, text: string, reason: string, changed: boolean}}
 */
function patchNoteMetadata(text, flags) {
  const source = String(text ?? '');

  // Only managed keys may be requested; anything else is ignored rather than
  // silently written, so no caller can smuggle in a new frontmatter key.
  const requested = [];
  const cleared = [];

  for (const [rawKey, value] of Object.entries(flags || {})) {
    if (!isManagedNoteMetadataKey(rawKey)) continue;
    const key = rawKey.trim().toLowerCase();

    if (value === true) {
      if (!requested.includes(key)) requested.push(key);
    } else if (value === false) {
      if (!cleared.includes(key)) cleared.push(key);
    }
  }

  if (!requested.length && !cleared.length) {
    return { ok: true, text: source, reason: '', changed: false };
  }

  const open = source.match(NOTE_FRONTMATTER_OPEN);

  // No frontmatter: only a positive request can create a block. Turning a flag
  // OFF in a document that has none is already satisfied, so it is a no-op.
  if (!open) {
    if (!requested.length) {
      return { ok: true, text: source, reason: '', changed: false };
    }

    const block = `---\n${requested.map((key) => `${key}: true`).join('\n')}\n---\n\n`;
    return { ok: true, text: block + source, reason: '', changed: true };
  }

  const rest = source.slice(open[0].length);
  const close = findNoteFrontmatterClose(rest);

  // An unterminated block is a malformed document: abort rather than guess
  // where the author's frontmatter was meant to end.
  if (!close) {
    return { ok: false, text: source, reason: 'malformed-frontmatter', changed: false };
  }

  const restLines = rest.split('\n');
  const frontmatterBody = restLines.slice(0, close.index).join('\n');
  const afterClose = restLines.slice(close.lineEnd).join('\n');

  const lines = frontmatterBody.length ? frontmatterBody.split('\n') : [];
  const wanted = new Set(requested);
  const turningOff = new Set(cleared);
  const out = [];
  const seen = new Set();

  for (const line of lines) {
    const match = line.match(/^([A-Za-z0-9_-]+)\s*:\s*(.*)$/);
    const key = match ? match[1].trim().toLowerCase() : '';

    if (match && wanted.has(key)) {
      // First occurrence wins; later duplicates are dropped so exactly one
      // managed line survives. This also makes a repeated patch idempotent.
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(`${match[1]}: true`);
      continue;
    }

    // Turning a managed key OFF removes the line entirely: absence is the "off"
    // state, and that is exactly what the ACT 1C reader already evaluates.
    if (match && turningOff.has(key)) continue;

    if (match && isManagedNoteMetadataKey(key)) {
      // A managed key that was not requested is left untouched.
      out.push(line);
      continue;
    }

    out.push(line);
  }

  for (const key of requested) {
    if (!seen.has(key)) out.push(`${key}: true`);
  }

  // Everything after the closing delimiter is copied through byte-for-byte.
  const body = out.join('\n');
  const rebuilt = `---\n${body}${body ? '\n' : ''}---\n${afterClose}`;

  return { ok: true, text: rebuilt, reason: '', changed: rebuilt !== source };
}

/**
 * Read the managed flags currently present in a document's frontmatter.
 *
 * Read-only counterpart, used by the action owner to decide which buttons are
 * meaningful for the active Note. Unknown keys and malformed input never throw.
 */
function readNoteMetadataFlags(text) {
  const flags = { knowledge: false, pinned: false, archived: false };

  const source = String(text ?? '');
  const open = source.match(NOTE_FRONTMATTER_OPEN);
  if (!open) return flags;

  const rest = source.slice(open[0].length);
  const close = findNoteFrontmatterClose(rest);

  // An unterminated block yields no flags rather than throwing.
  if (!close) return flags;

  const body = rest.split('\n').slice(0, close.index).join('\n');

  for (const line of body.split('\n')) {
    const match = line.match(/^([A-Za-z0-9_-]+)\s*:\s*(.*)$/);
    if (!match) continue;

    const key = match[1].trim().toLowerCase();
    if (!isManagedNoteMetadataKey(key)) continue;

    flags[key] = match[2].trim().replace(/^['"]|['"]$/g, '').toLowerCase() === 'true';
  }

  return flags;
}

function describeNoteActionTarget() {
  const active = globalThis.WORKSPACE_STATE?.activeFile || null;
  const handle = typeof currentSaveHandle !== 'undefined' ? currentSaveHandle : null;
  const session = typeof __virtualReportSession !== 'undefined' ? __virtualReportSession : null;

  // Report guards first: a virtual or saved Report is never metadata-eligible.
  if (session && session.kind === 'report') {
    return { eligible: false, reason: 'report-active' };
  }

  if (!active || !active.path || !active.handle || !handle) {
    return { eligible: false, reason: 'no-active-note' };
  }

  // Membership is proven by exact handle identity, never by name or H1.
  if (active.handle !== handle) {
    return { eligible: false, reason: 'not-a-workspace-note' };
  }

  return { eligible: true, reason: '', active };
}

/**
 * Apply one managed flag to the active Note.
 *
 * @param {'knowledge'|'pinned'|'archived'} key
 * @param {boolean} value
 * @returns {{ok: boolean, changed: boolean, path?: string, text?: string, saved?: boolean, saveFailed?: boolean, saveReason?: string, saveError?: string}}
 */
function applyActiveNoteMetadata(key, value) {
  const target = describeNoteActionTarget();

  if (!target.eligible) {
    globalThis.MME_APP?.showToast?.(
      NOTE_ACTION_UNAVAILABLE_MESSAGES[target.reason] || 'This action is not available.',
      'warn',
      2800
    );
    log?.(`Note action blocked: ${target.reason}`);
    return { ok: false, reason: target.reason };
  }

  if (!isManagedNoteMetadataKey(key)) {
    log?.(`Note action refused: unmanaged key ${key}`);
    return { ok: false, reason: 'unmanaged-key' };
  }

  const currentText = String((md && typeof md.value !== 'undefined' ? md.value : '') || '');
  const result = patchNoteMetadata(currentText, { [key]: value === true });

  if (!result.ok) {
    globalThis.MME_APP?.showToast?.(
      'The note has malformed frontmatter, so nothing was changed.',
      'error',
      3400
    );
    log?.(`Note action failed: ${result.reason}`);
    return { ok: false, reason: result.reason };
  }

  if (!result.changed) {
    log?.(`Note action no-op: ${key}=${value} already satisfied`);
    return { ok: true, changed: false, path: target.active.path };
  }

  // The live buffer is patched through the existing programmatic-change owner so
  // the editor, the mirror and the dirty flag all stay consistent. The writable
  // handle is untouched, and Save is NOT called.
  runProgrammaticTextChange(() => {
    md.value = result.text;
    if (typeof window.__cmSetText === 'function') window.__cmSetText(md.value);
  });

  dirty = true;
  setStatus?.(modeLabel?.() || 'Journal');
  updateDocumentTitle?.();

  // ACT 5B: Auto-Save after accepted Workspace metadata Quick Action.
  // patchNoteMetadata already returned changed=true, so a physical Save is
  // warranted. saveSmart() handles: write → captureTaskBaseline (saved baseline)
  // → dirty = false → scheduleWorkspaceIndexRebuild('save'). The click handler
  // already refreshes the Sidebar after this returns.
  // Return a Promise so callers can await completion; keep this a regular
  // (non-async) function so verbatim extraction by validation suites works.
  return saveSmart().then(
    (saveResult) => {
      if (saveResult && saveResult.ok === true) {
        log?.(`Note action applied and auto-Saved: ${key}=${value} path=${target.active.path}`);
        return {
          ok: true,
          changed: true,
          path: target.active.path,
          text: result.text,
          saved: true,
        };
      }

      // Save failed or was canceled — dirty remains true, user must Save manually.
      const reason = saveResult?.reason || 'unknown';
      log?.(`Note action auto-save failed: ${key}=${value} path=${target.active.path} reason=${reason}`);
      globalThis.MME_APP?.showToast?.(
        `Metadata applied but auto-Save failed (${reason}). Document remains unsaved.`,
        'error',
        4000
      );
      return {
        ok: true,
        changed: true,
        path: target.active.path,
        text: result.text,
        saveFailed: true,
        saveReason: reason,
      };
    },
    (e) => {
      // saveSmart rejected — dirty stays true so the user can retry Save manually.
      const msg = e?.message || String(e);
      log?.(`Note action auto-save threw: ${msg}`);
      globalThis.MME_APP?.showToast?.(
        `Metadata applied but auto-Save failed: ${msg}`,
        'error',
        4000
      );
      return {
        ok: true,
        changed: true,
        path: target.active.path,
        text: result.text,
        saveFailed: true,
        saveError: msg,
      };
    }
  );
}

function pinActiveNote() {
  return applyActiveNoteMetadata('pinned', true);
}

function unpinActiveNote() {
  return applyActiveNoteMetadata('pinned', false);
}

function addActiveNoteToKnowledge() {
  return applyActiveNoteMetadata('knowledge', true);
}

function removeActiveNoteFromKnowledge() {
  return applyActiveNoteMetadata('knowledge', false);
}

function archiveActiveNote() {
  return applyActiveNoteMetadata('archived', true);
}

function restoreActiveNote() {
  return applyActiveNoteMetadata('archived', false);
}

// ACT 6 — the Archive projection.
//
// Archive never makes a Note unreachable: archived Notes are excluded from
// Notes, Pinned and Knowledge, and are listed here instead. There is NO
// physical archive/ folder, no move, no copy and no removeEntry: an archived
// Note is still the same file in notes/, and Restore removes the flag from the
// live buffer like every other classification action.
function renderWorkspaceArchivePanel() {
  const container = document.getElementById('workspaceArchiveList');
  const badge = document.getElementById('workspaceArchiveBadge');

  if (!container) {
    log?.('Workspace Archive: render skipped; container missing');
    return;
  }

  // ACT 6: re-apply the persisted collapsed state on every render. This mirrors
  // the Notes/Knowledge panels, whose owner applies isWorkspacePanelCollapsed()
  // after each sidebar refresh. Without it the class set by a click would be
  // lost on the next Index rebuild, and the panel would silently spring open.
  // Every return path below runs after this, so the state is restored whether the
  // Archive is empty or populated.
  const archivePanel = document.getElementById('workspaceArchivePanel');
  if (archivePanel) {
    applyWorkspacePanelCollapsed(archivePanel, 'archive', isWorkspacePanelCollapsed('archive'));
  }

  const view = buildWorkspaceNotesViewModel();

  if (badge) badge.textContent = String(view.archivedNotes.length);

  if (!view.archivedNotes.length) {
    container.innerHTML = '<div class="workspaceEmpty">No archived notes</div>';
    return;
  }

  const rowOptions = getWorkspaceNoteRowOptions(view.archivedNotes);

  container.innerHTML = view.archivedNotes
    .map((note) => getWorkspaceNoteRowMarkup(note, { ...rowOptions(note), icon: '📦' }))
    .join('');

  window.updateWorkspaceActiveFileHighlight?.();

  log?.(`Workspace Archive: rendered archived=${view.archivedNotes.length}`);
}

// ACT 6 — the Active Note action row. It offers exactly the lifecycle actions,
// and only for a metadata-eligible active Workspace Note. Nothing here saves:
// every action leaves the document dirty for the user to Save.
//
// ACT V0 — this row is now the ONE AND ONLY Archive/Restore owner. The former
// global "Archive Active" control and its two owners (the physical
// archive/ copy+remove workflow and the capture-phase direct binder in
// js/workspace/workspace-controller.js) are removed, so Archive/Restore appears
// exactly once in the Sidebar. The contextual label comes from the LIVE buffer:
//   active non-archived eligible Note -> "Archive"  (archiveActiveNote)
//   active archived eligible Note    -> "Restore" (restoreActiveNote)
//   no eligible active Note          -> the row is emptied and hidden, the
//                                        same convention Pin/Knowledge already use.
// Both labels route to applyActiveNoteMetadata(), the single metadata writer:
// it patches the live buffer only, leaves the writable handle and currentSaveHandle
// untouched, and never calls Save.
function renderWorkspaceActiveNoteActions() {
  const host = document.getElementById('workspaceActiveActions');
  if (!host) return;

  const target = describeNoteActionTarget();

  if (!target.eligible) {
    host.innerHTML = '';
    host.hidden = true;
    return;
  }

  host.hidden = false;

  const flags = readNoteMetadataFlags(String(md?.value ?? ''));

  const actions = [
    flags.pinned ? ['Unpin', 'unpinActiveNote'] : ['Pin', 'pinActiveNote'],
    flags.knowledge
      ? ['Remove from Knowledge', 'removeActiveNoteFromKnowledge']
      : ['Add to Knowledge', 'addActiveNoteToKnowledge'],
    flags.archived ? ['Restore', 'restoreActiveNote'] : ['Archive', 'archiveActiveNote'],
  ];

  host.innerHTML = actions
    .map(
      ([label, handler]) =>
        `<button type="button" class="workspaceActiveActionBtn" data-note-action="${handler}">${escapeHtml(
          label
        )}</button>`
    )
    .join('');

  if (host.__noteActionsBound) return;
  host.__noteActionsBound = true;

  host.addEventListener('click', async (event) => {
    const btn = event.target?.closest?.('[data-note-action]');
    if (!btn) return;

    event.preventDefault();
    const name = btn.dataset.noteAction;
    const fn = globalThis[name];

    if (typeof fn !== 'function') {
      log?.(`Note action unavailable: ${name}`);
      return;
    }

    await fn();
    renderWorkspaceActiveNoteActions();
    renderWorkspaceActivePanel?.();
  });
}

function getWorkspaceNoteDate(record) {
  const saved = String(record?.date || '').trim();
  if (WORKSPACE_NOTE_DATE_SHAPE.test(saved)) return saved;

  const fromName = String(record?.name || '').match(WORKSPACE_DATED_NOTE_FILENAME);
  if (fromName) return fromName[1];

  return '';
}

// Primary label: saved H1, else the filename basename. The basename fallback is
// the ACT 1B storage name, so `note.MD` falls back consistently.
function getWorkspaceNoteTitle(record) {
  const h1 = String(record?.title || '').trim();
  if (h1) return h1;

  const name = String(record?.name || '').trim();
  if (name) return name.replace(/\.md$/i, '');

  return String(record?.path || '').split('/').pop() || 'Untitled';
}

// Deterministic secondary physical identity. `ambiguous` is true when several
// rendered rows share one visible title, which is exactly when the path badge is
// worth showing; otherwise the filename alone is enough.
function getWorkspaceNoteSecondaryIdentity(record, ambiguous) {
  const name = String(record?.name || '').trim();
  const path = String(record?.path || '').trim();

  return ambiguous ? path : name;
}

function compareWorkspaceNotesForList(a, b) {
  const dateA = getWorkspaceNoteDate(a);
  const dateB = getWorkspaceNoteDate(b);

  if (dateA !== dateB) return dateB.localeCompare(dateA);

  return String(a?.name || '').localeCompare(String(b?.name || ''));
}

// The single derived Sidebar view model.
function buildWorkspaceNotesViewModel() {
  const index = WORKSPACE_INDEX_STATE || {};

  const source = Array.isArray(index.byKind?.notes) && index.byKind.notes.length
    ? index.byKind.notes
    : (Array.isArray(index.files) ? index.files.filter((f) => f?.kind === 'notes') : []);

  const activeNotes = source.filter((note) => !globalThis.isWorkspaceFileArchived?.(note));
  const archivedNotes = source.filter((note) => globalThis.isWorkspaceFileArchived?.(note));

  // Pinned and Knowledge are INDEPENDENT derivations over the same records.
  // Pinned is sorted with the same comparator, so its presentation order never
  // depends on the incidental order of the source Index.
  const pinnedNotes = activeNotes
    .filter((note) => note?.pinned === true)
    .sort(compareWorkspaceNotesForList);
  const knowledgeNotes = activeNotes
    .filter((note) => note?.knowledge === true)
    .sort(compareWorkspaceNotesForList);

  // A pinned Note is presented only inside the Pinned subsection, so it is
  // removed from the chronological list (no duplicate row).
  const chronologicalNotes = activeNotes
    .filter((note) => note?.pinned !== true)
    .sort(compareWorkspaceNotesForList);

  // Dated Notes keep the existing descending chronological grouping. No
  // monthly-calendar behaviour is introduced here.
  const groups = new Map();

  for (const note of chronologicalNotes) {
    const date = getWorkspaceNoteDate(note);
    if (!date) continue;

    const label = getJournalMonthGroupLabel(date);
    if (!groups.has(label)) groups.set(label, []);
    groups.get(label).push(note);
  }

  // Newest month first, ordered on the group's newest date so the sequence is
  // deterministic even when a group label repeats.
  const datedGroups = Array.from(groups.entries())
    .map(([label, notes]) => ({
      label,
      date: notes[0] ? getWorkspaceNoteDate(notes[0]) : '',
      notes,
    }))
    .sort((a, b) => String(b.date).localeCompare(String(a.date)));

  const undatedNotes = chronologicalNotes.filter((note) => !getWorkspaceNoteDate(note));

  return {
    source,
    activeNotes,
    pinnedNotes,
    knowledgeNotes,
    archivedNotes,
    chronologicalNotes,
    datedGroups,
    undatedNotes,
  };
}

// Titles are derived at render time from the saved Index, so an unsaved editor
// H1 can never change a Sidebar title: only a physical Save plus Index rebuild
// produces a new saved record.
function getWorkspaceNoteRowMarkup(note, options = {}) {
  const kind = 'notes';
  const path = String(note?.path || '');
  const name = String(note?.name || '');
  const title = getWorkspaceNoteTitle(note);
  const date = getWorkspaceNoteDate(note);
  const secondary = getWorkspaceNoteSecondaryIdentity(note, options.ambiguous);
  const icon = String(options.icon || '📄');

  const secondaryHtml = secondary
    ? `<span class="workspaceNoteSecondary">${escapeHtml(secondary)}</span>`
    : '';

  return `
    <button
      type="button"
      class="workspaceJournalItem"
      data-workspace-file="1"
      data-kind="${kind}"
      data-path="${escapeHtml(path)}"
      data-name="${escapeHtml(name)}"
      data-secondary="${escapeHtml(secondary)}"
      title="${escapeHtml(path)}"
    >
      <span class="workspaceJournalIcon" aria-hidden="true">${escapeHtml(icon)}</span>
      <span class="workspaceJournalBody">
        <span class="workspaceJournalTitle">${escapeHtml(title)}</span>
        ${secondaryHtml}
        <span class="workspaceJournalDate">${escapeHtml(date || '')}</span>
      </span>
    </button>
  `;
}

// Ambiguity is decided per rendered set, so a duplicated H1 in Notes and the
// same duplicated H1 in Knowledge each get their own path badge.
function getWorkspaceNoteRowOptions(notes) {
  const counts = new Map();

  for (const note of notes) {
    const title = getWorkspaceNoteTitle(note);
    counts.set(title, (counts.get(title) || 0) + 1);
  }

  return (note) => ({ ambiguous: (counts.get(getWorkspaceNoteTitle(note)) || 0) > 1 });
}

// ACT 4 — the Notes projection. It reuses the EXISTING Journals panel host
// (workspaceJournalsPanel / workspaceJournalsList), the existing row markup, the
// existing month grouping and the existing collapse behaviour.
function renderWorkspaceNotesPanel() {
  const container = document.getElementById('workspaceJournalsList');
  const badge = document.getElementById('workspaceJournalsBadge');

  if (!container) {
    log?.('Workspace Notes: render skipped; container missing');
    return;
  }

  const view = buildWorkspaceNotesViewModel();

  if (badge) badge.textContent = String(view.activeNotes.length);

  if (!view.activeNotes.length) {
    container.innerHTML = '<div class="workspaceEmpty">No notes</div>';
    return;
  }

  const rowOptions = getWorkspaceNoteRowOptions(view.activeNotes);

  const pinnedHtml = view.pinnedNotes.length
    ? `
      <div class="workspaceJournalGroup" data-notes-group="pinned">
        <div class="workspaceJournalGroupTitle">Pinned</div>
        ${view.pinnedNotes.map((note) => getWorkspaceNoteRowMarkup(note, rowOptions(note))).join('')}
      </div>
    `
    : '';

  const datedHtml = view.datedGroups
    .map(
      (group) => `
        <div class="workspaceJournalGroup" data-notes-group="dated" data-notes-group-label="${escapeHtml(
          group.label
        )}">
          <div class="workspaceJournalGroupTitle">${escapeHtml(group.label)}</div>
          ${group.notes.map((note) => getWorkspaceNoteRowMarkup(note, rowOptions(note))).join('')}
        </div>
      `
    )
    .join('');

  // Undated Notes stay visible, after the dated groups, and only when present.
  const undatedHtml = view.undatedNotes.length
    ? `
      <div class="workspaceJournalGroup" data-notes-group="undated">
        <div class="workspaceJournalGroupTitle">Undated</div>
        ${view.undatedNotes.map((note) => getWorkspaceNoteRowMarkup(note, rowOptions(note))).join('')}
      </div>
    `
    : '';

  container.innerHTML = `
    <div class="workspaceJournalTimeline" data-notes-view="notes">
      ${pinnedHtml}
      ${datedHtml}
      ${undatedHtml}
    </div>
  `;

  window.updateWorkspaceActiveFileHighlight?.();

  log?.(
    `Workspace Notes: rendered active=${view.activeNotes.length} pinned=${
      view.pinnedNotes.length
    } groups=${view.datedGroups.length} undated=${view.undatedNotes.length} archived=${
      view.archivedNotes.length
    } indexReady=${WORKSPACE_INDEX_STATE?.ready}`
  );
}

// ACT 4 — the Knowledge projection. It renders into the EXISTING Concepts panel
// host, keeping that panel's location, collapse key ('concepts'), row wiring,
// path data attributes, empty-state behaviour and scroll behaviour. Only the
// SOURCE changes: from the retired physical concepts/ files to active Notes
// with knowledge === true. Knowledge owns no file collection and no separate
// store, and its rows navigate to exactly the same physical Notes as Notes.
function renderWorkspaceKnowledgePanel() {
  const container = document.getElementById('workspaceConceptsList');
  const badge = document.getElementById('workspaceConceptsBadge');

  if (!container) {
    log?.('Workspace Knowledge: render skipped; container missing');
    return;
  }

  const view = buildWorkspaceNotesViewModel();

  if (badge) badge.textContent = String(view.knowledgeNotes.length);

  if (!view.knowledgeNotes.length) {
    container.innerHTML = '<div class="workspaceEmpty">No knowledge notes</div>';
    return;
  }

  const rowOptions = getWorkspaceNoteRowOptions(view.knowledgeNotes);

  container.innerHTML = view.knowledgeNotes
    .map((note) => getWorkspaceNoteRowMarkup(note, { ...rowOptions(note), icon: '🧠' }))
    .join('');

  window.updateWorkspaceActiveFileHighlight?.();

  log?.(
    `Workspace Knowledge: rendered knowledge=${view.knowledgeNotes.length} from active=${
      view.activeNotes.length
    }`
  );
}

// ACT 4 — RETAINED LEGACY NAME, now adapted. The Journal Timeline projection IS
// the Notes projection; this entry point is kept so every existing caller (the
// buildWorkspaceIndex() finalizer list, the controller, late modules and the
// existing validator bindings) continues to work unchanged. It owns no logic.
function renderWorkspaceJournalTimeline() {
  renderWorkspaceNotesPanel();
}

// ACT 4 — RETAINED LEGACY, still inert. This overlay is keyed to
// data-kind="journals" rows, which the ACT 4 Notes renderer no longer produces.
// ACT 4 derives every Sidebar title directly from the saved Index at render
// time, so this second pass is unnecessary; it is kept only so the existing
// call site and validator bindings stay valid. It performs no I/O.
// Removal ACT: the Sidebar cleanup package.
function updateWorkspaceJournalSidebarTitlesFromIndex() {
  try {
    if (!WORKSPACE_INDEX_STATE?.ready) return;

    document
      .querySelectorAll('.workspaceFileItem[data-workspace-file="1"][data-kind="journals"]')
      .forEach((btn) => {
        const path = btn.dataset.path || '';
        const nameEl = btn.querySelector('.workspaceFileName');

        if (!path || !nameEl) return;

        const parsed = WORKSPACE_INDEX_STATE.byPath?.get(path);
        if (!parsed) return;

        const title = String(parsed.title || '').trim();
        const fallback = String(btn.dataset.name || '').trim();
        const display = title || fallback;

        nameEl.textContent = display;
        btn.title = `${path}${title ? ` — ${title}` : ''}`;
        btn.dataset.displayTitle = display;
      });
  } catch (e) {
    log?.(`Workspace: journal sidebar title update failed: ${e?.message || e}`);
  }
}

function updateWorkspaceJournalSidebarTitlesFromIndexSafe() {
  try {
    updateWorkspaceJournalSidebarTitlesFromIndex();
  } catch {}
}

// ACT 2B — RETAINED LEGACY, not adapted. New Concept writes into the retired
// folders.concepts handle, which no longer exists after ACT 1B, so this entry
// point always stops at the guard above and cannot create a file. Rewriting it
// as Note creation is creation UX, which the canonical plan defers past the
// post-2C structural checkpoint (Section 10).
// Removal ACT: the Sidebar/creation cleanup after the ACT 2C checkpoint.
async function createNewConcept() {
  if (!WORKSPACE_STATE.rootHandle || !WORKSPACE_STATE.folders?.concepts) {
    showToast?.('Open a workspace first', 'error', 2600);
    log?.('Workspace: New Concept blocked because workspace is not ready');
    return;
  }

  // ACT G2B: Before New Concept replaces editor content, run the Report leave
  // decision. Cancel creates/opens nothing. Save or Discard proceeds once.
  if (typeof globalThis.guardUnsavedReportBeforeDocumentSwitch === 'function') {
    const guard = await globalThis.guardUnsavedReportBeforeDocumentSwitch();
    if (!guard || guard.ok !== true) {
      log?.('Workspace: New Concept blocked by Report guard');
      return;
    }
  } else if (typeof confirmDiscardIfDirty === 'function') {
    if (!confirmDiscardIfDirty()) {
      log?.('Workspace: New Concept cancelled by dirty document prompt');
      return;
    }
  }

  const rawName = prompt('Concept name?');

  if (rawName === null) {
    log?.('Workspace: New Concept cancelled');
    return;
  }

  const fileName = normalizeConceptFileName(rawName);

  if (!fileName) {
    showToast?.('Concept name is required', 'error', 2600);
    return;
  }

  const conceptHandle = await WORKSPACE_STATE.folders.concepts.getFileHandle(fileName, {
    create: true,
  });

  const existingFile = await conceptHandle.getFile();
  let text = await existingFile.text();

  const wasEmpty = !text.trim();

  if (wasEmpty) {
    text = createConceptStarterMarkdown(fileName);

    const writable = await conceptHandle.createWritable();
    await writable.write(text);
    await writable.close();
  }

  WORKSPACE_STATE.activeFile = {
    kind: 'concepts',
    name: fileName,
    path: `concepts/${fileName}`,
    handle: conceptHandle,
  };

  persistActiveWorkspaceFile?.();

  openTextDocument({
    text,
    fileName,
    fileHandle: conceptHandle,
    reason: 'workspace new concept',
  });

  // ACT G2B: Clear Report identity at the safe target-activation boundary.
  globalThis.clearReportIdentityAfterTransition?.();

  if (typeof globalThis.refreshWorkspaceSidebar === 'function') {
    await globalThis.refreshWorkspaceSidebar();
  }

  window.updateWorkspaceActiveFileHighlight?.();
  renderWorkspaceActivePanel?.();
  renderWorkspaceTasksPanel?.();
  renderWorkspaceRelatedPanel?.();

  showToast?.(wasEmpty ? `Created ${fileName}` : `Opened ${fileName}`, 'ok', 1800);

  log?.(
    wasEmpty
      ? `Workspace: created concept ${fileName}`
      : `Workspace: opened existing concept ${fileName}`
  );
}
