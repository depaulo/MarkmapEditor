// @ts-nocheck
var lastGenerateSelection = null;
// ACT R1A — Report Composer, session-local selection surface.
// Reuses existing Workspace Index and Report Dictionary.
// Does NOT create a second parser, second Index, second editor, or second Save owner.
(function () {
  'use strict';

  // =========================================================================
  // Expanded View Blocks integration
  // =========================================================================

  function getExpandedViewBlocks() {
    return (typeof globalThis !== 'undefined' && globalThis.MME_EXPANDED_VIEW_BLOCKS) ||
           (typeof window !== 'undefined' && window.MME_EXPANDED_VIEW_BLOCKS) ||
           null;
  }

  function buildExpandedViewNavigator(links) {
    var blocks = getExpandedViewBlocks();
    if (blocks && typeof blocks.buildNavigator === 'function') {
      return blocks.buildNavigator(links);
    }
    var anchors = (links || []).map(function (l) {
      return '<a href="#' + escapeAttr(l.id) + '" class="wsIndexNavLink">' + escapeHtml(l.label) + '</a>';
    }).join('');
    return '<nav class="wsIndexNavigator" aria-label="Sections">' + anchors + '</nav>';
  }

  function buildExpandedViewSectionContainer(options) {
    var blocks = getExpandedViewBlocks();
    if (blocks && typeof blocks.buildSectionContainer === 'function') {
      return blocks.buildSectionContainer(options);
    }
    var id = options.id ? ' id="' + escapeAttr(options.id) + '"' : '';
    var ariaLabel = options.ariaLabel ? ' aria-label="' + escapeAttr(options.ariaLabel) + '"' : '';
    var className = options.className ? ' ' + escapeAttr(options.className) : '';
    var titleHtml = options.title ? '<h2 class="wsIndexSectionTitle">' + escapeHtml(options.title) + '</h2>' : '';
    var summaryHtml = options.summary ? '<div class="wsIndexSectionSummary">' + escapeHtml(options.summary) + '</div>' : '';
    var contentHtml = options.content || '';
    return '<section class="wsIndexSection' + className + '"' + id + ariaLabel + '>' + titleHtml + summaryHtml + contentHtml + '</section>';
  }

  function buildExpandedViewDisclosureButton(options) {
    var blocks = getExpandedViewBlocks();
    if (blocks && typeof blocks.buildDisclosureButton === 'function') {
      return blocks.buildDisclosureButton(options);
    }
    var id = options.id ? ' id="' + escapeAttr(options.id) + '"' : '';
    var controlsId = options.controlsId ? ' aria-controls="' + escapeAttr(options.controlsId) + '"' : '';
    var expanded = options.expanded ? 'true' : 'false';
    var ariaLabel = options.ariaLabel ? ' aria-label="' + escapeAttr(options.ariaLabel) + '"' : '';
    var className = options.className ? ' ' + escapeAttr(options.className) : '';
    var label = escapeHtml(options.label || 'Show more');
    return '<button type="button" class="wsIndexDisclosure' + className + '"' + id + controlsId + ' aria-expanded="' + expanded + '"' + ariaLabel + '>' + label + '</button>';
  }

  function buildExpandedViewEmptyState(options) {
    var blocks = getExpandedViewBlocks();
    if (blocks && typeof blocks.buildEmptyState === 'function') {
      return blocks.buildEmptyState(options);
    }
    var className = options.className ? ' ' + escapeAttr(options.className) : '';
    var titleHtml = options.title ? '<div class="wsIndexEmptyTitle">' + escapeHtml(options.title) + '</div>' : '';
    var textHtml = options.text ? '<div class="wsIndexEmptyText">' + escapeHtml(options.text) + '</div>' : '';
    var actionHtml = options.actionHtml || '';
    return '<div class="wsIndexEmptyWorkspace' + className + '">' + titleHtml + textHtml + actionHtml + '</div>';
  }

  function buildExpandedViewNotReadyState(options) {
    var blocks = getExpandedViewBlocks();
    if (blocks && typeof blocks.buildNotReadyState === 'function') {
      return blocks.buildNotReadyState(options);
    }
    var className = options.className ? ' ' + escapeAttr(options.className) : '';
    var messageHtml = '<div class="wsIndexNotReadyMessage">' + escapeHtml(options.message || 'Loading…') + '</div>';
    var actionHtml = options.actionHtml || '';
    return '<div class="wsIndexNotReady' + className + '">' + messageHtml + actionHtml + '</div>';
  }

  // =========================================================================
  // Period semantics helpers (Phase 3)
  // =========================================================================

    function buildExpandedViewScrollView(contentHtml, options) {
    var blocks = getExpandedViewBlocks();
    if (blocks && typeof blocks.buildScrollView === 'function') {
      return blocks.buildScrollView(contentHtml, options);
    }
    var className = options.className ? ' ' + escapeAttr(options.className) : '';
    var id = options.id ? ' id="' + escapeAttr(options.id) + '"' : '';
    var stickyHeaderHtml = options.stickyHeaderHtml || '';
    return '<div class="reportComposerView' + className + '"' + id + '>' + stickyHeaderHtml + '<div class="reportComposerBody">' + contentHtml + '</div></div>';
  }

  function buildExpandedViewLabelValueRow(label, value, options) {
    var blocks = getExpandedViewBlocks();
    if (blocks && typeof blocks.buildLabelValueRow === 'function') {
      return blocks.buildLabelValueRow(label, value, options);
    }
    var wrapperClass = options?.wrapperClass ? ' ' + escapeAttr(options.wrapperClass) : '';
    var labelClass = options?.labelClass ? ' ' + escapeAttr(options.labelClass) : '';
    var valueClass = options?.valueClass ? ' ' + escapeAttr(options.valueClass) : '';
    return '<div class="reportComposerDomainRow' + wrapperClass + '"><span class="reportComposerDomainLabel' + labelClass + '">' + escapeHtml(label) + '</span><span class="reportComposerDomainValue' + valueClass + '">' + escapeHtml(value) + '</span></div>';
  }

  function buildExpandedViewDomainHeader(options) {
    var blocks = getExpandedViewBlocks();
    if (blocks && typeof blocks.buildDomainHeader === 'function') {
      try {
        return blocks.buildDomainHeader(options);
      } catch (e) {
        // Fallback to local implementation if shared blocks' escapeAttr is not ready
      }
    }
    var domainLabel = escapeHtml((options.domain || '').charAt(0).toUpperCase() + (options.domain || '').slice(1));
    var count = Number.isFinite(options.count) ? String(options.count) : '0';
    var enabled = options.enabled !== false;
    var periodOverride = options.periodOverride || null;
    var periodBadge = periodOverride ? '<span class="reportComposerPeriodBadge" title="Per-section period override">' + escapeHtml(periodOverride.startDate || '—') + ' → ' + escapeHtml(periodOverride.endDate || '—') + '</span>' : '';
    var checkboxId = 'reportComposerDomain' + (options.domain || '').charAt(0).toUpperCase() + (options.domain || '').slice(1);
    var checkboxHtml = '<label class="reportComposerOrderCheckLabel"><input type="checkbox" id="' + escapeAttr(checkboxId) + '" data-report-domain="' + escapeAttr(options.domain || '') + '"' + (enabled ? ' checked' : '') + '><span>' + domainLabel + '</span></label>';
    var countHtml = '<span class="reportComposerDomainValue">' + count + '</span>';
    return '<div class="reportComposerSectionHeader">' + checkboxHtml + countHtml + periodBadge + '</div>';
  }

  function buildExpandedViewTableChrome(tableHtml, options) {
    var blocks = getExpandedViewBlocks();
    if (blocks && typeof blocks.buildTableChrome === 'function') {
      try {
        return blocks.buildTableChrome(tableHtml, options);
      } catch (e) {
        // Fallback to local implementation if shared blocks' escapeAttr is not ready
      }
    }
    var className = options?.className ? ' ' + escapeHtml(options.className) : '';
    var style = options?.maxHeight ? ' style="max-height:' + escapeHtml(options.maxHeight) + ';overflow:auto;"' : '';
    return '<div class="reportComposerTableChrome' + className + '"' + style + '>' + tableHtml + '</div>';
  }

  function buildExpandedViewReviewDomainCard(options) {
    var blocks = getExpandedViewBlocks();
    if (blocks && typeof blocks.buildReviewDomainCard === 'function') {
      try {
        return blocks.buildReviewDomainCard(options);
      } catch (e) {
        // Fallback to local implementation if shared blocks' escapeAttr is not ready
      }
    }
    var domainLabel = escapeHtml((options.domain || '').charAt(0).toUpperCase() + (options.domain || '').slice(1));
    var count = Number.isFinite(options.count) ? String(options.count) : '0';
    var periodOverride = options.periodOverride || null;
    var periodBadge = periodOverride ? '<span class="reportComposerPeriodBadge">' + escapeHtml(periodOverride.startDate || '—') + ' → ' + escapeHtml(periodOverride.endDate || '—') + '</span>' : '';
    var disclosureId = options.disclosureId || ('disclosure-' + (options.domain || ''));
    var contentId = disclosureId + '-content';
    var expanded = options.initiallyExpanded ? 'true' : 'false';
    var disclosureLabel = expanded ? 'Show less' : 'Show more (' + count + ')';
    var disclosureBtn = '<button type="button" class="wsIndexDisclosure" id="' + escapeHtml(disclosureId) + '" aria-controls="' + escapeHtml(contentId) + '" aria-expanded="' + expanded + '">' + escapeHtml(disclosureLabel) + '</button>';
    var tableWrapper = '<div id="' + escapeHtml(contentId) + '" class="reportComposerDomainContent" ' + (options.initiallyExpanded ? '' : 'hidden') + '>' + (options.tableHtml || '') + '</div>';
    var header = '<div class="reportComposerSectionHeader"><span class="reportComposerSectionTitle">' + domainLabel + '</span>' + periodBadge + disclosureBtn + '</div>';
    return '<div class="reportComposerSectionBlock">' + header + tableWrapper + '</div>';
  }

  // Inclusive boundaries: startDate <= recordDate <= endDate
  // Both dates required before Build Selection; invalid period blocks it.

  // Parse an ISO date string into a Date at start of day. Returns null if invalid.
  function parseIsoDate(dateStr) {
    if (!dateStr) return null;
    var m = String(dateStr).match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return null;
    var y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
    if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
    var dt = new Date(y, mo - 1, d);
    if (dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== d) return null;
    return dt;
  }

  // Format a Date as YYYY-MM-DD
  function formatIsoDate(dt) {
    var y = dt.getFullYear();
    var mo = String(dt.getMonth() + 1).padStart(2, '0');
    var d = String(dt.getDate()).padStart(2, '0');
    return y + '-' + mo + '-' + d;
  }

  // Log a Composer action once to the app Logs panel (never per render item,
  // never record titles/note contents or file paths).
  function logComposer(message) {
    try {
      var fn = globalThis.log || (globalThis.MME_APP && globalThis.MME_APP.log);
      if (typeof fn === 'function') fn('[Report Composer] ' + message);
    } catch {}
  }

  // Normalize and validate a period. Returns an object with:
  //   status: 'complete' | 'incomplete' | 'invalid'
  //   error: null | 'Start date must be on or before End date.'
  //   startDate, endDate: normalized ISO strings or ''
  function normalizePeriod(startDate, endDate) {
    var start = startDate ? parseIsoDate(startDate) : null;
    var end = endDate ? parseIsoDate(endDate) : null;

    if (!start && !end) {
      return { status: 'incomplete', error: null, startDate: '', endDate: '' };
    }
    if (!start || !end) {
      return { status: 'incomplete', error: null, startDate: start ? formatIsoDate(start) : '', endDate: end ? formatIsoDate(end) : '' };
    }
    if (start > end) {
      return { status: 'invalid', error: 'Start date must be on or before End date.', startDate: formatIsoDate(start), endDate: formatIsoDate(end) };
    }
    return { status: 'complete', error: null, startDate: formatIsoDate(start), endDate: formatIsoDate(end) };
  }

  // Check if a date falls within an inclusive period.
  function isDateWithinInclusivePeriod(dateStr, period) {
    if (!period || !period.startDate || !period.endDate) return false;
    if (!dateStr) return false;
    var dt = parseIsoDate(dateStr);
    if (!dt) return false;
    var start = parseIsoDate(period.startDate);
    var end = parseIsoDate(period.endDate);
    return dt >= start && dt <= end;
  }

  // ---- Period presets (shared via MME_REPORT_PERIOD) ---
  // Per runbook B3.2: Last week (Mon-Sun), Last month, Last 3 months, Last year.
  function getPeriodModule() {
    return (
      (typeof globalThis !== 'undefined' && globalThis.MME_REPORT_PERIOD) ||
      (typeof window !== 'undefined' && window.MME_REPORT_PERIOD) ||
      null
    );
  }

  function getComposerPeriodPresets() {
    var periodModule = getPeriodModule();
    if (periodModule) return periodModule.getPresetDefinitions();
    // Fallback (should not happen in normal operation)
    return [
      { id: 'week', label: 'Last 7 days' },
      { id: 'month', label: 'Last 1 month' },
      { id: 'quarter', label: 'Last 3 months' },
      { id: 'year', label: 'Last 12 months' },
      { id: 'custom', label: 'Custom' },
    ];
  }

  function getComposerPeriodPresetRange(presetId) {
    var periodModule = getPeriodModule();
    if (periodModule) return periodModule.computePresetRange(presetId, periodModule.getNow());
    return null;
  }

  // Convert a normalized quarter (YYYY-Qn) to a date range [startDate, endDate].
  function quarterToRange(quarterStr) {
    if (!quarterStr) return null;
    var m = String(quarterStr).match(/^(\d{4})-Q([1-4])$/);
    if (!m) return null;
    var y = Number(m[1]), q = Number(m[2]);
    var startMonth = (q - 1) * 3;
    var start = new Date(y, startMonth, 1);
    var endMonth = startMonth + 2;
    var end = new Date(y, endMonth + 1, 0); // last day of endMonth
    return { startDate: formatIsoDate(start), endDate: formatIsoDate(end) };
  }

  // Check if a quarter intersects a period (inclusive).
  function quarterIntersectsPeriod(quarterStr, period) {
    var range = quarterToRange(quarterStr);
    if (!range) return false;
    return isDateWithinInclusivePeriod(range.startDate, period) ||
           isDateWithinInclusivePeriod(range.endDate, period) ||
           (parseIsoDate(range.startDate) <= parseIsoDate(period.endDate) &&
            parseIsoDate(range.endDate) >= parseIsoDate(period.startDate));
  }

// =========================================================================
// Module-local Composer state (session-only)
// =========================================================================

// Ordens canônicas das seções do relatório.
// 'summary' e 'closing' são blocos narrativos escritos pelo usuário;
// 'projects', 'tasks', 'notes' vêm da seleção revisada.
// 'Sources' é sempre anexado por último, fora do reorder.
// Apenas 'projects', 'tasks' e 'notes' são móveis entre si.
const REPORT_MOVABLE_SECTIONS = Object.freeze([
  'projects', 'tasks', 'notes'
]);

const REPORT_SECTION_ORDER = Object.freeze([
  'summary', 'projects', 'tasks', 'notes', 'closing'
]);

const initialState = {
  config: {
    period: {
      startDate: '',
      endDate: '',
      inclusive: true,
      presetId: '',
    },
    includedDomains: {
      projects: true,
      tasks: true,
      notes: false,
    },
    sections: {
      projects: { enabled: true, periodOverride: null, initialView: 'table', groupBy: 'stage', sortBy: 'name' },
      tasks: { enabled: true, periodOverride: null, initialView: 'grouped-list', groupBy: 'status', sortBy: 'priority' },
      notes: { enabled: false, periodOverride: null, initialView: 'text', groupBy: 'reason', sortBy: 'date' }
    },
    sectionOrder: [...REPORT_SECTION_ORDER],
    narrative: {
      summary: { enabled: false, text: '' },
      closing: { enabled: false, text: '' }
    }
  },
  selection: {
    projectIds: [],
    taskIds: [],
    notePaths: [],
  },
  workflow: {
    step: 'configure',
  },
  projection: {
    eligibleProjectIds: [],
    eligibleTaskIds: [],
    eligibleNotePaths: [],
    diagnostics: []
  }
};

let state = Object.freeze({ ...initialState });

// In-memory revision of the Composer config. The Workspace Host snapshot may
// be stale (captured before recent edits); each config-mutating setter bumps
// this revision so composerRestoreState can ignore outdated snapshots.
// Never stored in getState(), Markdown, or frontmatter.
let sharedConfigRevision = 0;

// Posição de rolagem do Configure, mantida na sessão (memória apenas).
// Nunca gravada no frontmatter nem no Markdown.


// Normaliza uma lista de IDs de seção: Summary sempre primeiro,
// Closing sempre último; apenas 'projects', 'tasks' e 'notes' são móveis
// entre si no meio. Remove duplicatas, ignora IDs desconhecidos.
function normalizeReportOrder(order) {
  const allowed = new Set(REPORT_MOVABLE_SECTIONS);
  const middle = [...new Set(
    (Array.isArray(order) ? order : []).filter(id => allowed.has(id))
  )];
  for (const id of REPORT_MOVABLE_SECTIONS) {
    if (!middle.includes(id)) middle.push(id);
  }
  return ['summary', ...middle, 'closing'];
}

// Move uma seção uma posição para cima (step=-1) ou baixo (step=1).
// Summary (primeiro) e Closing (último) nunca se movem; apenas as
// três seções de dados podem mudar de posição entre si.
// Retorna a ordem inalterada se o movimento for inválido.
function moveReportSection(order, id, step) {
  const next = normalizeReportOrder(order);
  const from = next.indexOf(id);
  const to = from + step;
  if ((step !== -1 && step !== 1) ||
      from < 1 || from >= next.length - 1 ||
      to < 1 || to >= next.length - 1) return next;
  [next[from], next[to]] = [next[to], next[from]];
  return next;
}

function resetState() {
  state = Object.freeze({ ...initialState });
}


// =========================================================================
// Project eligibility (Phase 4)
// =========================================================================

function collectProjectPeriodMatches(project, period) {
  var matchReasons = [];
  var periodValues = {};

  if (project.expectedOrder && quarterIntersectsPeriod(project.expectedOrder.canonical, period)) {
    matchReasons.push('expected-order');
    periodValues.expectedOrder = project.expectedOrder;
  }
  if (project.expectedDelivery && quarterIntersectsPeriod(project.expectedDelivery.canonical, period)) {
    matchReasons.push('expected-delivery');
    periodValues.expectedDelivery = project.expectedDelivery;
  }
  if (project.expectedBilling && quarterIntersectsPeriod(project.expectedBilling.canonical, period)) {
    matchReasons.push('expected-billing');
    periodValues.expectedBilling = project.expectedBilling;
  }

  return {
    matchReasons: matchReasons,
    periodValues: periodValues,
    eligible: matchReasons.length > 0
  };
}


// =========================================================================
// Task eligibility (Phase 5)
// =========================================================================

function classifyTaskForPeriod(task, period, noteDate) {
  var matchReasons = [];
  var relevantDates = {};

  if (!period || !period.endDate) return { matchReasons: [], relevantDates: {}, eligible: false };

  var endDate = parseIsoDate(period.endDate);
  if (!endDate) return { matchReasons: [], relevantDates: {}, eligible: false };

  var dueDate = task.dueDate ? parseIsoDate(task.dueDate) : null;
  var completedDate = task.completedDate ? parseIsoDate(task.completedDate) : null;
  var done = Boolean(task.done);

  if (dueDate) {
    relevantDates.dueDate = task.dueDate;
  }
  if (completedDate) {
    relevantDates.completedDate = task.completedDate;
  }

  // An open Task is eligible as "open at period end" even without a due date;
  // do not discard it solely for lack of an optional field.
  if (!done && (!dueDate || dueDate <= endDate)) {
    matchReasons.push('open-at-period-end');
  }
  if (!done && dueDate && isDateWithinInclusivePeriod(task.dueDate, period)) {
    matchReasons.push('due-in-period');
  }
  if (done && completedDate && isDateWithinInclusivePeriod(task.completedDate, period)) {
    matchReasons.push('completed-in-period');
  }
  // K2: Overdue = already late when the period starts; due inside the period is Due.
  var startDate = period.startDate ? parseIsoDate(period.startDate) : null;
  if (!done && dueDate && (startDate ? dueDate < startDate : dueDate < endDate)) {
    matchReasons.push('overdue-at-period-end');
  }
  // K2 ongoing/new: Ongoing is always reported; New = opened in the period
  // (task opened= date, else the note's date when the task has no opened date).
  var status = String(task.effectiveStatus || task.status || '').toLowerCase();
  if (!done && status === 'ongoing') matchReasons.push('ongoing');
  var createdSrc = task.openedDate || (noteDate || '');
  if (!done && createdSrc && isDateWithinInclusivePeriod(createdSrc, period)) {
    matchReasons.push('created-in-period');
    relevantDates.createdDate = createdSrc;
  }

  return {
    matchReasons: matchReasons,
    relevantDates: relevantDates,
    eligible: matchReasons.length > 0
  };
}


// =========================================================================
// Note eligibility (Phase 6)
// =========================================================================

function classifyNoteForPeriod(note, period) {
  var matchReasons = [];
  var documentDate = note.date || '';
  var dateKind = '';

  if (documentDate) {
    dateKind = 'dated';
    if (isDateWithinInclusivePeriod(documentDate, period)) {
      matchReasons.push('dated-in-period');
    }
  } else {
    dateKind = 'undated';
    matchReasons.push('undated-manual');
  }

  return {
    path: note.path || '',
    title: note.title || '',
    documentDate: documentDate,
    dateKind: dateKind,
    matchReasons: matchReasons,
    eligible: matchReasons.length > 0
  };
}


// =========================================================================
// Eligibility projection (Phase 7)
// =========================================================================

function buildEligibilityProjection(indexSnapshot, composerState, periodOverride) {
  // periodOverride (per-section effective period) takes precedence over the
  // global period. null means inherit the global period.
  var period = periodOverride || composerState.config.period;
  var includedDomains = composerState.config.includedDomains;
  var selection = composerState.selection;

  var periodNorm = normalizePeriod(period.startDate, period.endDate);
  var periodValid = periodNorm.status === 'complete';

  var eligibleProjects = [];
  var eligibleTasks = [];
  var eligibleNotes = [];
  var diagnostics = [];

  // Workspace presence is owned by WORKSPACE_STATE.rootHandle (the Workspace
  // file-handle owner), NOT by the Index snapshot. The Index (WORKSPACE_INDEX_STATE)
  // owns readiness and the record collections; it has no rootHandle field.
  var indexReady = indexSnapshot && indexSnapshot.ready === true;
  var workspaceAvailable = Boolean(
    typeof globalThis !== 'undefined' &&
    globalThis.WORKSPACE_STATE &&
    globalThis.WORKSPACE_STATE.rootHandle
  );

  if (!workspaceAvailable) {
    diagnostics.push({ code: 'no-workspace', detail: 'Open a Workspace to compose a Report.', level: 'info' });
  } else if (!indexReady) {
    diagnostics.push({ code: 'index-building', detail: 'Preparing Workspace records…', level: 'info' });
  } else {
    if (includedDomains.projects && indexSnapshot.projects) {
      for (var i = 0; i < indexSnapshot.projects.length; i += 1) {
        var proj = indexSnapshot.projects[i];
        var match = collectProjectPeriodMatches(proj, periodNorm.status === 'complete' ? periodNorm : { startDate: '', endDate: '' });
        if (match.eligible) {
          eligibleProjects.push({
            id: proj.projectId || proj.sourcePath || 'project-' + i,
            name: proj.name || '',
            stage: proj.stage || '',
            state: proj.state || '',
            periodValues: match.periodValues,
            matchReasons: match.matchReasons,
            sourcePath: proj.sourcePath || '',
            sourceLine: Number(proj.sourceLine) || 0,
            created: proj.created || ''
          });
        }
      }
    }
    if (includedDomains.tasks && indexSnapshot.tasks) {
      var noteDateByPath = {};
      if (indexSnapshot.files) {
        for (var _f = 0; _f < indexSnapshot.files.length; _f += 1) {
          var _nf = indexSnapshot.files[_f];
          if (_nf.path && _nf.date) noteDateByPath[_nf.path] = _nf.date;
        }
      }
      for (var j = 0; j < indexSnapshot.tasks.length; j += 1) {
        var task = indexSnapshot.tasks[j];
        var classification = classifyTaskForPeriod(task, periodNorm.status === 'complete' ? periodNorm : { startDate: '', endDate: '' }, noteDateByPath[task.filePath] || '');
        if (classification.eligible) {
          eligibleTasks.push({
            id: task.filePath + ':' + task.line,
            text: task.text || '',
            status: task.effectiveStatus || (task.done ? 'done' : 'open'),
            relevantDates: classification.relevantDates,
            matchReasons: classification.matchReasons,
            sourcePath: task.filePath || '',
            sourceLine: Number(task.line) || 0,
            priority: r2TaskPriority(task),
            sourceNoteDate: noteDateByPath[task.filePath] || '',
            context: task.context || null
          });
        }
      }
    }
    if (includedDomains.notes && indexSnapshot.files) {
      for (var k = 0; k < indexSnapshot.files.length; k += 1) {
        var note = indexSnapshot.files[k];
        var classification = classifyNoteForPeriod(note, periodNorm.status === 'complete' ? periodNorm : { startDate: '', endDate: '' });
        if (classification.eligible) {
          eligibleNotes.push({
            path: note.path || '',
            title: note.title || '',
            documentDate: note.date || '',
            dateKind: classification.dateKind,
            matchReasons: classification.matchReasons,
            sourcePath: note.path || ''
          });
        }
      }
    }
  }

  var eligibleProjectIdSet = new Set(eligibleProjects.map(function (p) { return p.id; }));
  var eligibleTaskIdSet = new Set(eligibleTasks.map(function (t) { return t.id; }));
  var eligibleNotePathSet = new Set(eligibleNotes.map(function (n) { return n.path; }));

  // Compute parked counts: selected IDs that are no longer eligible under
  // the current effective period. They stay selected but are "outside this
  // period · kept for later" until the user clears them or the period changes.
  var parkedProjects = 0;
  var parkedTasks = 0;
  var parkedNotes = 0;
  for (var s = 0; s < selection.projectIds.length; s += 1) {
    if (!eligibleProjectIdSet.has(selection.projectIds[s])) {
      parkedProjects++;
    }
  }
  for (var t = 0; t < selection.taskIds.length; t += 1) {
    if (!eligibleTaskIdSet.has(selection.taskIds[t])) {
      parkedTasks++;
    }
  }
  for (var n = 0; n < selection.notePaths.length; n += 1) {
    if (!eligibleNotePathSet.has(selection.notePaths[n])) {
      parkedNotes++;
    }
  }
  // Info-level diagnostics (Composer shows the parked count in the section
  // header instead of warnings). The detail text matches the line shown UI-side.
  if (parkedProjects > 0) {
    diagnostics.push({ code: 'parked-project', detail: parkedProjects + ' selected projects outside this period · kept for later', level: 'info' });
  }
  if (parkedTasks > 0) {
    diagnostics.push({ code: 'parked-task', detail: parkedTasks + ' selected tasks outside this period · kept for later', level: 'info' });
  }
  if (parkedNotes > 0) {
    diagnostics.push({ code: 'parked-note', detail: parkedNotes + ' selected notes outside this period · kept for later', level: 'info' });
  }

  var sourceAvailable = workspaceAvailable && indexReady;
  return {
    projects: eligibleProjects,
    tasks: eligibleTasks,
    notes: eligibleNotes,
    diagnostics: diagnostics,
    periodValid: periodValid,
    periodError: periodNorm.error,
    workspaceAvailable: workspaceAvailable,
    indexReady: indexReady,
    ok: sourceAvailable,
    parked: {
      projects: parkedProjects,
      tasks: parkedTasks,
      notes: parkedNotes
    }
  };
}

// =========================================================================
// Default selection policy (Phase 8)
// =========================================================================

var defaultSelectionApplied = false;
var lastDefaultPeriodKey = '';

function applyDefaultSelection(projection, composerState) {
  if (!projection.periodValid) return;

  var periodKey = composerState.config.period.startDate + '|' + composerState.config.period.endDate;
  if (defaultSelectionApplied && lastDefaultPeriodKey === periodKey) return;

  var selection = composerState.selection;

  if (composerState.config.includedDomains.projects) {
    selection.projectIds = projection.projects.map(function (p) { return p.id; });
  }

  if (composerState.config.includedDomains.tasks) {
    // K2 default task selection: Ongoing + Done/New/Due/Overdue in the period.
    // Backlog and plain open to-dos stay listed but unticked (tick by hand).
    var K2_DEFAULT = ['ongoing', 'completed-in-period', 'created-in-period', 'due-in-period', 'overdue-at-period-end'];
    selection.taskIds = projection.tasks
      .filter(function (t) {
        if (String(t.status || '').toLowerCase() === 'backlog') return false;
        return K2_DEFAULT.some(function (r) { return t.matchReasons.indexOf(r) >= 0; });
      })
      .map(function (t) { return t.id; });
  }

  if (composerState.config.includedDomains.notes) {
    selection.notePaths = projection.notes
      .filter(function (n) { return n.matchReasons.indexOf('dated-in-period') >= 0; })
      .map(function (n) { return n.path; });
  } else {
    selection.notePaths = [];
  }

  defaultSelectionApplied = true;
  lastDefaultPeriodKey = periodKey;
}

function resetDefaultSelection() {
  defaultSelectionApplied = false;
  lastDefaultPeriodKey = '';
}


// =========================================================================
// UI rendering helpers (Phase 9)
// =========================================================================

// Translate internal match-reason IDs into readable labels for the UI.
// Never label a forecast quarter as a created date or an actual order/billing
// date; keep the existing quarter-overlap behavior.
function readableMatchReason(reason, domain) {
  var labels = {
    projects: {
      'expected-order': 'Expected Order quarter overlaps period',
      'expected-delivery': 'Expected Delivery quarter overlaps period',
      'expected-billing': 'Expected Billing quarter overlaps period',
    },
    tasks: {
      'open-at-period-end': 'Open at period end',
      'due-in-period': 'Due within period',
      'completed-in-period': 'Completed within period',
      'overdue-at-period-end': 'Overdue at period end',
    },
    notes: {
      'dated-in-period': 'Document date within period',
      'undated-manual': 'Undated (manual)',
    },
  };
  var domainLabels = labels[domain] || {};
  return domainLabels[reason] || reason;
}

function escapeHtml(text) {
  if (!text) return '';
  var div = document.createElement('div');
  div.textContent = String(text);
  return div.innerHTML;
}

function escapeAttr(str) {
  return escapeHtml(str);
}

// Sanitizador HTML local (sem CDN, sem dependências externas).
// Remove tags não permitidas, atributos de evento e URLs inseguras.
// Permite apenas: h1-h6, p, ul, ol, li, table, thead, tbody, tr, th, td,
// hr, strong, em, b, i, blockquote, pre, code, br, a, span, div.
// Para <a> permite apenas href (se não for javascript:/data:/vbscript:).
function sanitizeHtml(html) {
  if (!html) return '';
  var div = document.createElement('div');
  div.innerHTML = html;

  var allowedTags = {
    h1: 1, h2: 1, h3: 1, h4: 1, h5: 1, h6: 1,
    p: 1, ul: 1, ol: 1, li: 1,
    table: 1, thead: 1, tbody: 1, tr: 1, th: 1, td: 1,
    hr: 1, strong: 1, em: 1, b: 1, i: 1,
    blockquote: 1, pre: 1, code: 1, br: 1,
    a: 1, span: 1, div: 1
  };
  var allowedAttrs = {
    a: ['href'],
    th: ['colspan', 'rowspan'],
    td: ['colspan', 'rowspan']
  };
  var unsafeUrlPrefixes = ['javascript:', 'data:', 'vbscript:', 'file:'];

  function clean(node) {
    if (node.nodeType === Node.TEXT_NODE) return;
    if (node.nodeType !== Node.ELEMENT_NODE) {
      node.parentNode.removeChild(node);
      return;
    }
    var tag = node.nodeName.toLowerCase();
    if (!allowedTags[tag]) {
      // Remove a tag mas mantém os filhos
      var parent = node.parentNode;
      while (node.firstChild) {
        parent.insertBefore(node.firstChild, node);
      }
      parent.removeChild(node);
      return;
    }
    // Remove atributos não permitidos ou perigosos
    var attrs = node.attributes;
    for (var i = attrs.length - 1; i >= 0; i--) {
      var attr = attrs[i];
      var name = attr.name.toLowerCase();
      // Remove atributos de evento e style
      if (name.indexOf('on') === 0 || name === 'style' || name === 'class' || name === 'id') {
        node.removeAttribute(name);
        continue;
      }
      // Para <a>, valida href
      if (tag === 'a' && name === 'href') {
        var href = attr.value;
        var unsafe = false;
        for (var j = 0; j < unsafeUrlPrefixes.length; j++) {
          if (href.toLowerCase().indexOf(unsafeUrlPrefixes[j]) === 0) {
            unsafe = true;
            break;
          }
        }
        if (unsafe) {
          node.removeAttribute(name);
        }
        continue;
      }
      // Remove atributos não na whitelist
      var tagAttrs = allowedAttrs[tag] || [];
      if (tagAttrs.indexOf(name) < 0) {
        node.removeAttribute(name);
      }
    }
    // Recursão nos filhos
    var child = node.firstChild;
    while (child) {
      var next = child.nextSibling;
      clean(child);
      child = next;
    }
  }

  clean(div);
  return div.innerHTML;
}

// Extrai o corpo do Markdown removendo o frontmatter YAML (entre ---).
function stripFrontmatter(markdown) {
  if (!markdown) return '';
  var trimmed = markdown.trim();
  if (trimmed.indexOf('---') === 0) {
    var first = trimmed.indexOf('---', 0);
    var second = trimmed.indexOf('---', first + 3);
    if (second > first) {
      return trimmed.substring(second + 3);
    }
  }
  return markdown;
}

// ACT 1: Simplify task inclusion reasons in the Reader.
// Operates on already-sanitized HTML inside contentDiv.
// Detects generated task tables (columns: Task | Status | Due / Completed | Included because).
// - If every displayed task shares the same nonempty reason: show it once below Tasks,
//   and drop the reason column from all task tables.
// - If reasons differ: number distinct reasons in first-seen order, add a superscript
//   beside the corresponding task name, and list each reason once below the task groups.
// - If the table structure is unrecognized: keep the original column untouched.
// All UI is built with DOM APIs and textContent; no HTML strings are inserted.
function simplifyTaskReasons(contentDiv) {
  if (!contentDiv) return;

  var tables = contentDiv.querySelectorAll('table');
  var taskTables = [];

  // Identify tables that match the generated task-table structure.
  for (var i = 0; i < tables.length; i++) {
    var table = tables[i];
    var firstRow = table.querySelector('tr');
    if (!firstRow) continue;
    var cells = firstRow.querySelectorAll('th, td');
    if (cells.length < 4) continue;
    var firstHeader = cells[0] ? cells[0].textContent.trim() : '';
    var lastHeader = cells[cells.length - 1] ? cells[cells.length - 1].textContent.trim() : '';
    if (firstHeader === 'Task' && lastHeader === 'Included because') {
      taskTables.push(table);
    }
  }

  if (taskTables.length === 0) return;

  // Collect all reason cells (last column of each data row) across task tables.
  // Skip header rows (first cell is <th>).
  var reasonCells = [];
  taskTables.forEach(function (table) {
    var rows = table.querySelectorAll('tbody tr');
    rows.forEach(function (row) {
      var rowCells = row.querySelectorAll('td');
      if (rowCells.length >= 4) {
        var lastCell = rowCells[rowCells.length - 1];
        if (lastCell && lastCell.textContent.trim() !== '') {
          reasonCells.push({ cell: lastCell, text: lastCell.textContent.trim() });
        }
      }
    });
  });

  if (reasonCells.length === 0) return;

  // Distinct nonempty reasons in first-seen order.
  var distinctReasons = [];
  reasonCells.forEach(function (rc) {
    if (distinctReasons.indexOf(rc.text) < 0) {
      distinctReasons.push(rc.text);
    }
  });

  // Build the reason summary block (used in both branches).
  var buildReasonSummary = function () {
    var wrapper = document.createElement('div');
    wrapper.className = 'reportReaderTaskReasons';
    var title = document.createElement('p');
    title.className = 'reportReaderTaskReasonsTitle';
    title.textContent = 'Included because:';
    wrapper.appendChild(title);
    var list = document.createElement('ul');
    list.className = 'reportReaderTaskReasonsList';
    distinctReasons.forEach(function (reason, idx) {
      var item = document.createElement('li');
      item.className = 'reportReaderTaskReasonsItem';
      var num = document.createElement('span');
      num.className = 'reportReaderTaskReasonsNum';
      num.textContent = (idx + 1) + '.';
      item.appendChild(num);
      var text = document.createElement('span');
      text.className = 'reportReaderTaskReasonsText';
      text.textContent = reason;
      item.appendChild(text);
      list.appendChild(item);
    });
    wrapper.appendChild(list);
    return wrapper;
  };

  // Find the insertion point: after the last task table, before the next section heading.
  var lastTable = taskTables[taskTables.length - 1];
  var insertAfter = lastTable;
  var node = lastTable.nextSibling;
  while (node) {
    if (node.nodeType === 1) {
      var tag = node.nodeName.toLowerCase();
      if (tag === 'h1' || tag === 'h2') break;
      insertAfter = node;
    }
    node = node.nextSibling;
  }

  var parent = lastTable.parentNode;

  if (distinctReasons.length === 1) {
    // Single shared reason: drop the reason column from all task tables.
    taskTables.forEach(function (table) {
      // Remove reason header cell.
      var headerRow = table.querySelector('thead tr');
      if (headerRow) {
        var headerCells = headerRow.querySelectorAll('th');
        if (headerCells.length >= 4) {
          var lastHeader = headerCells[headerCells.length - 1];
          if (lastHeader && lastHeader.textContent.trim() === 'Included because') {
            lastHeader.remove();
          }
        }
      }
      // Remove reason cell from data rows.
      var rows = table.querySelectorAll('tbody tr');
      rows.forEach(function (row) {
        var cells = row.querySelectorAll('td');
        if (cells.length >= 4) {
          var last = cells[cells.length - 1];
          if (last) last.remove();
        }
      });
    });
    // Show the reason once below Tasks.
    var summary = buildReasonSummary();
    parent.insertBefore(summary, insertAfter.nextSibling);
  } else {
    // Multiple reasons: number them, add superscript beside task name.
    var reasonIndex = {};
    distinctReasons.forEach(function (reason, idx) {
      reasonIndex[reason] = idx + 1;
    });

    taskTables.forEach(function (table) {
      // Remove reason header cell.
      var headerRow = table.querySelector('thead tr');
      if (headerRow) {
        var headerCells = headerRow.querySelectorAll('th');
        if (headerCells.length >= 4) {
          var lastHeader = headerCells[headerCells.length - 1];
          if (lastHeader && lastHeader.textContent.trim() === 'Included because') {
            lastHeader.remove();
          }
        }
      }
      var rows = table.querySelectorAll('tbody tr');
      rows.forEach(function (row) {
        var cells = row.querySelectorAll('td');
        if (cells.length < 4) return;
        // First cell is the task name; last cell is the reason.
        var nameCell = cells[0];
        var reasonCell = cells[cells.length - 1];
        var reasonText = reasonCell ? reasonCell.textContent.trim() : '';
        if (!reasonText || reasonIndex[reasonText] == null) return;

        // Drop the reason column.
        reasonCell.remove();

        // Add superscript beside the task name.
        var sup = document.createElement('sup');
        sup.className = 'reportReaderTaskReasonSup';
        sup.textContent = reasonIndex[reasonText];
        nameCell.appendChild(sup);
      });
    });

    // List each reason once below the task groups.
    var summary = buildReasonSummary();
    parent.insertBefore(summary, insertAfter.nextSibling);
  }
}

// ACT 1: Wrap report sections in semantic wrappers.
// Only recognized section headings (Summary, Projects, Tasks, Notes, Closing)
// get wrappers. Header (doc title/period) and Sources remain fixed outside.
// If boundaries are ambiguous, keeps body generic (no wrapping, no content loss).
function wrapReaderSections(contentDiv) {
  if (!contentDiv) return;

  var sectionNames = ['Summary', 'Projects', 'Tasks', 'Notes', 'Closing'];
  var children = Array.from(contentDiv.childNodes);
  var result = [];
  var currentWrapper = null;

  for (var i = 0; i < children.length; i++) {
    var node = children[i];
    if (node.nodeType !== 1) {
      // Nós de texto entre elementos: preservar no resultado atual
      if (currentWrapper) {
        currentWrapper.appendChild(node);
      } else {
        result.push(node);
      }
      continue;
    }

    var tag = node.nodeName.toLowerCase();
    var text = node.textContent.trim();

    if (tag === 'h2' && sectionNames.indexOf(text) >= 0) {
      // Fecha wrapper anterior e inicia um novo
      if (currentWrapper) {
        result.push(currentWrapper);
      }
      currentWrapper = document.createElement('div');
      currentWrapper.className = 'reportReaderSection reportReaderSection-' + text.toLowerCase();
      currentWrapper.appendChild(node);
    } else if (currentWrapper) {
      if (tag === 'h2' && sectionNames.indexOf(text) >= 0) {
        // Novo título de seção: fecha wrapper atual, inicia novo
        result.push(currentWrapper);
        currentWrapper = document.createElement('div');
        currentWrapper.className = 'reportReaderSection reportReaderSection-' + text.toLowerCase();
        currentWrapper.appendChild(node);
      } else if (tag === 'h2' && text === 'Sources') {
        // Sources é apresentação fixa: fecha wrapper atual, deixa Sources como nó solto
        if (currentWrapper) {
          result.push(currentWrapper);
          currentWrapper = null;
        }
        result.push(node);
      } else {
        currentWrapper.appendChild(node);
      }
    } else {
      // Nó antes do primeiro título de seção, ou após Sources sem wrapper ativo
      result.push(node);
    }
  }

  if (currentWrapper) {
    result.push(currentWrapper);
  }

  // Reconstruir o contentDiv com a nova ordem (evita que appendChild mova
  // wrappers para o final e deixe nós soltos para trás)
  while (contentDiv.firstChild) {
    contentDiv.removeChild(contentDiv.firstChild);
  }
  for (var i = 0; i < result.length; i++) {
    contentDiv.appendChild(result[i]);
  }
}

// --- Reader font size (ACT 3) ---
// Stored in localStorage; never written to .md. Applies to Reader content only.
var READER_FONT_SIZE_KEY = 'mme-report-reader-font-size';
var READER_FONT_SIZES = [0.75, 0.875, 1, 1.125, 1.25, 1.375, 1.5];
var READER_FONT_SIZE_DEFAULT_IDX = 2; // 1.0

function getReaderFontSizeIdx() {
  try {
    var raw = localStorage.getItem(READER_FONT_SIZE_KEY);
    if (raw !== null) {
      var v = Number(raw);
      if (!isNaN(v)) {
        var i = READER_FONT_SIZES.indexOf(v);
        if (i >= 0) return i;
      }
    }
  } catch (e) {}
  return READER_FONT_SIZE_DEFAULT_IDX;
}

function setReaderFontSize(idx) {
  if (idx < 0) idx = 0;
  if (idx >= READER_FONT_SIZES.length) idx = READER_FONT_SIZES.length - 1;
  try {
    localStorage.setItem(READER_FONT_SIZE_KEY, String(READER_FONT_SIZES[idx]));
  } catch (e) {}
  return idx;
}

function getReaderFontSize() {
  return READER_FONT_SIZES[getReaderFontSizeIdx()];
}

function getReaderFontSizePercent() {
  return Math.round(getReaderFontSize() * 100);
}

function adjustReaderFontSize(delta) {
  var idx = getReaderFontSizeIdx() + delta;
  return setReaderFontSize(idx);
}

// Content zoom: scales the content column children (text, controls, tables,
// spacing) with CSS zoom. Toolbar, navigator and action bar stay at 100%.
function applyReportContentZoom(view, columnSelector, labelSelector, scale) {
  if (!view) return;
  var column = view.querySelector(columnSelector);
  if (column) {
    Array.prototype.forEach.call(column.children, function (child) {
      child.style.zoom = scale === 1 ? '' : String(scale);
    });
  }
  var label = view.querySelector(labelSelector);
  if (label) label.textContent = Math.round(scale * 100) + '%';
}

// Read-only review row: name, match reasons, source path. No generation, no Save.
function reviewRecordRow(rec) {
  var row = document.createElement('div');
  row.className = 'reportComposerReviewRow';
  var name = document.createElement('div');
  name.className = 'reportComposerReviewName';
  name.textContent = rec.name || 'Untitled';
  var meta = document.createElement('div');
  meta.className = 'reportComposerReviewMeta';
  var parts = [];
  if (rec.reasons && rec.reasons.length) {
    var reasons = rec.reasons.map(function (r) { return readableMatchReason(r, rec.domain); });
    parts.push('Match: ' + escapeHtml(reasons.join(', ')));
  }
  if (rec.sourcePath) parts.push('Source: ' + escapeHtml(rec.sourcePath));
  meta.textContent = parts.join('  •  ');
  row.appendChild(name);
  row.appendChild(meta);
  return row;
}


function renderComposerView(host) {
  if (state.workflow && state.workflow.step === 'generated') {
    renderReaderView(host);
    return;
  }

  const container = getComposerContainer();
  if (!container) return;

  // Preserve scroll positions: content column + individual section lists
  var existingContentCol = container.querySelector('.reportComposerContentCol');
  var contentColScrollTop = existingContentCol ? existingContentCol.scrollTop : 0;
  var listScrollTops = {};
  if (existingContentCol) {
    var lists = existingContentCol.querySelectorAll('.reportComposerSectionList');
    lists.forEach(function (list) {
      if (list.id) listScrollTops[list.id] = list.scrollTop;
    });
  }

  container.innerHTML = '';
  var periodNorm = normalizePeriod(state.config.period.startDate, state.config.period.endDate);
  var projection = buildEligibilityProjection(
    typeof globalThis !== 'undefined' && globalThis.WORKSPACE_INDEX_STATE ? globalThis.WORKSPACE_INDEX_STATE : null,
    state
  );
  if (projection.periodValid && !defaultSelectionApplied) {
    applyDefaultSelection(projection, state);
  }

  var orderedSectionIds = normalizeReportOrder(state.config.sectionOrder || REPORT_SECTION_ORDER);
  var sectionConfigs = state.config.sections || {};
  var narrativeConfig = state.config.narrative || {};

  var navigatorLinks = [
    { id: 'reportComposerSection-global-period', label: 'Global Period' },
    { id: 'reportComposerSection-sections-order', label: 'Sections and Order' }
  ];
  orderedSectionIds.forEach(function (id) {
    var label = id.charAt(0).toUpperCase() + id.slice(1);
    if (id === 'summary') label = 'Summary & Highlights';
    else if (id === 'closing') label = 'Closing & Next Steps';
    else label = label + (sectionConfigs[id] && sectionConfigs[id].enabled ? '' : ' (disabled)');
    navigatorLinks.push({ id: 'reportComposerSection-' + id, label: label });
  });
  var navigatorHtml = buildExpandedViewNavigator(navigatorLinks);

  // --- Build Global Period card ---
  var periodCard = document.createElement('div');
  periodCard.className = 'reportComposerSettingsCard';
  periodCard.id = 'reportComposerSection-global-period';

  var periodCardTitle = document.createElement('div');
  periodCardTitle.className = 'reportComposerSettingsCardTitle';
  periodCardTitle.textContent = 'Global Period';
  periodCard.appendChild(periodCardTitle);

  var presetLabel = document.createElement('label');
  presetLabel.className = 'reportComposerFieldLabel';
  presetLabel.setAttribute('for', 'reportComposerPeriodPreset');
  presetLabel.textContent = 'Period preset';
  var presetSelect = document.createElement('select');
  presetSelect.id = 'reportComposerPeriodPreset';
  presetSelect.className = 'reportComposerPeriodPreset';
  var presets = getComposerPeriodPresets();
  presets.forEach(function (p) {
    var opt = document.createElement('option');
    opt.value = p.id;
    opt.textContent = p.label;
    presetSelect.appendChild(opt);
  });
  // Set the preset select to match the current presetId (or 'custom' if none)
  presetSelect.value = state.config.period.presetId || 'custom';
  presetSelect.addEventListener('change', function () {
    var val = presetSelect.value;
    var periodModule = getPeriodModule();
    var result = periodModule ? periodModule.applyPreset(val) : null;
    if (result) {
      startInput.value = result.startDate;
      endInput.value = result.endDate;
      setPeriod(result.startDate || null, result.endDate || null, result.presetId);
      renderComposerView(host);
    }
  });
  periodCard.appendChild(presetLabel);
  periodCard.appendChild(presetSelect);

  var periodInputs = document.createElement('div');
  periodInputs.className = 'reportComposerPeriodInputs';

  var startLabel = document.createElement('label');
  startLabel.className = 'reportComposerFieldLabel';
  startLabel.setAttribute('for', 'reportComposerStartDate');
  startLabel.textContent = 'Start date';
  var startInput = document.createElement('input');
  startInput.type = 'date';
  startInput.id = 'reportComposerStartDate';
  startInput.className = 'reportComposerPeriodInput';
  startInput.value = state.config.period.startDate || '';
  startInput.addEventListener('change', function () {
    setPeriod(startInput.value || null, endInput.value || null, 'custom');
    renderComposerView(host);
  });
  var endLabel = document.createElement('label');
  endLabel.className = 'reportComposerFieldLabel';
  endLabel.setAttribute('for', 'reportComposerEndDate');
  endLabel.textContent = 'End date';
  var endInput = document.createElement('input');
  endInput.type = 'date';
  endInput.id = 'reportComposerEndDate';
  endInput.className = 'reportComposerPeriodInput';
  endInput.value = state.config.period.endDate || '';
  endInput.addEventListener('change', function () {
    setPeriod(startInput.value || null, endInput.value || null, 'custom');
    renderComposerView(host);
  });
  periodInputs.appendChild(startLabel);
  periodInputs.appendChild(startInput);
  periodInputs.appendChild(endLabel);
  periodInputs.appendChild(endInput);
  periodCard.appendChild(periodInputs);

  var periodValueDiv = document.createElement('div');
  periodValueDiv.className = 'reportComposerPeriodValue';
  periodValueDiv.setAttribute('id', 'reportComposerPeriodValue');
  if (periodNorm.status === 'complete') {
    periodValueDiv.textContent = 'Period: ' + periodNorm.startDate + ' to ' + periodNorm.endDate + ' (inclusive)';
  } else if (periodNorm.status === 'invalid') {
    periodValueDiv.textContent = 'Period: ' + (periodNorm.startDate || '—') + ' to ' + (periodNorm.endDate || '—') + ' — ' + (periodNorm.error || 'Invalid period');
    periodValueDiv.className += ' reportComposerPeriodInvalid';
  } else {
    periodValueDiv.textContent = 'Period: —';
  }
  periodCard.appendChild(periodValueDiv);

  // --- Build Sections and Order card ---
  var sectionsCard = document.createElement('div');
  sectionsCard.className = 'reportComposerSettingsCard';
  sectionsCard.id = 'reportComposerSection-sections-order';

  var sectionsCardTitle = document.createElement('div');
  sectionsCardTitle.className = 'reportComposerSettingsCardTitle';
  sectionsCardTitle.textContent = 'Sections and Order';
  sectionsCard.appendChild(sectionsCardTitle);

  var sectionsList = document.createElement('div');
  sectionsList.className = 'reportComposerSectionsList';

  orderedSectionIds.forEach(function (id, index) {
    var isMovable = REPORT_MOVABLE_SECTIONS.indexOf(id) >= 0;
    var sectionEnabled = (id === 'summary' || id === 'closing')
      ? Boolean(narrativeConfig[id] && narrativeConfig[id].enabled)
      : Boolean(sectionConfigs[id] && sectionConfigs[id].enabled);
    var isFirstMovable = index === 1;
    var isLastMovable = index === orderedSectionIds.length - 2;

    var row = document.createElement('div');
    row.className = 'reportComposerOrderRow';

    var label = document.createElement('label');
    label.className = 'reportComposerOrderCheckLabel';
    var input = document.createElement('input');
    input.type = 'checkbox';
    input.id = 'reportComposerOrder' + id.charAt(0).toUpperCase() + id.slice(1);
    input.checked = sectionEnabled;
    input.dataset.reportSectionOrder = id;
    input.addEventListener('change', function () {
      if (id === 'summary' || id === 'closing') {
        setSectionNarrative(id, input.checked, null);
      } else {
        setDomain(id, input.checked);
      }
      renderComposerView(host);
    });
    var span = document.createElement('span');
    span.textContent = id.charAt(0).toUpperCase() + id.slice(1);
    label.appendChild(input);
    label.appendChild(span);
    row.appendChild(label);

    var controls = document.createElement('span');
    controls.className = 'reportComposerOrderControls';

    var upBtn = document.createElement('button');
    upBtn.type = 'button';
    upBtn.className = 'reportComposerOrderButton';
    upBtn.setAttribute('data-report-section-up', id);
    upBtn.setAttribute('aria-label', 'Move ' + id.charAt(0).toUpperCase() + id.slice(1) + ' up');
    upBtn.disabled = !isMovable || index <= 1;
    upBtn.textContent = '\u2191';
    upBtn.addEventListener('click', function () {
      var newOrder = moveReportSection(orderedSectionIds, id, -1);
      setSectionOrder(newOrder);
      renderComposerView(host);
    });

    var downBtn = document.createElement('button');
    downBtn.type = 'button';
    downBtn.className = 'reportComposerOrderButton';
    downBtn.setAttribute('data-report-section-down', id);
    downBtn.setAttribute('aria-label', 'Move ' + id.charAt(0).toUpperCase() + id.slice(1) + ' down');
    downBtn.disabled = !isMovable || index >= orderedSectionIds.length - 2;
    downBtn.textContent = '\u2193';
    downBtn.addEventListener('click', function () {
      var newOrder = moveReportSection(orderedSectionIds, id, 1);
      setSectionOrder(newOrder);
      renderComposerView(host);
    });

    controls.appendChild(upBtn);
    controls.appendChild(downBtn);
    row.appendChild(controls);

    sectionsList.appendChild(row);
  });
  sectionsCard.appendChild(sectionsList);

  var batchDiv = document.createElement('div');
  batchDiv.className = 'reportComposerBatchActions';
  ['Select all sections', 'Deselect all sections'].forEach(function (labelText) {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'reportComposerBatchButton';
    btn.textContent = labelText;
    var checkAll = labelText.indexOf('Select') === 0;
    btn.addEventListener('click', function () {
      setSectionsEnabled({
        summary: checkAll,
        projects: checkAll,
        tasks: checkAll,
        notes: checkAll,
        closing: checkAll
      });
      renderComposerView(host);
    });
    batchDiv.appendChild(btn);
  });
  sectionsCard.appendChild(batchDiv);

  // --- Build section cards for each section in order ---
  var sectionCards = [];
  orderedSectionIds.forEach(function (id) {
    var isMovable = REPORT_MOVABLE_SECTIONS.includes(id);
    var sectionEnabled = (id === 'summary' || id === 'closing')
      ? Boolean(narrativeConfig[id] && narrativeConfig[id].enabled)
      : Boolean(sectionConfigs[id] && sectionConfigs[id].enabled);
    if (!sectionEnabled) return;

    if (id === 'summary') {
      // Summary narrative card
      var summaryCard = document.createElement('div');
      summaryCard.className = 'reportComposerSectionCard';
      summaryCard.id = 'reportComposerSection-summary';

      var cardTitle = document.createElement('div');
      cardTitle.className = 'reportComposerSectionCardTitle';

      var titleLabel = document.createElement('label');
      titleLabel.className = 'reportComposerOrderCheckLabel';
      var titleInput = document.createElement('input');
      titleInput.type = 'checkbox';
      titleInput.id = 'reportComposerCardSummary';
      titleInput.checked = true;
      titleInput.dataset.reportDomain = 'summary';
      titleInput.addEventListener('change', function () {
        setSectionNarrative('summary', titleInput.checked, null);
        renderComposerView(host);
      });
      var titleSpan = document.createElement('span');
      titleSpan.textContent = 'Summary & Highlights';
      titleLabel.appendChild(titleInput);
      titleLabel.appendChild(titleSpan);
      cardTitle.appendChild(titleLabel);

      summaryCard.appendChild(cardTitle);

      // Summary textarea
      var summaryLabel = document.createElement('label');
      summaryLabel.className = 'reportComposerFieldLabel';
      summaryLabel.setAttribute('for', 'reportComposerNarrativeSummary');
      summaryLabel.textContent = 'Summary text';
      var summaryTextarea = document.createElement('textarea');
      summaryTextarea.id = 'reportComposerNarrativeSummary';
      summaryTextarea.className = 'reportComposerNarrativeText';
      summaryTextarea.value = narrativeConfig.summary.text || '';
      summaryTextarea.addEventListener('input', function () {
        setSectionNarrative('summary', true, summaryTextarea.value, false);
      });
      summaryCard.appendChild(summaryLabel);
      summaryCard.appendChild(summaryTextarea);

      sectionCards.push(summaryCard);
    } else if (id === 'closing') {
      // Closing narrative card
      var closingCard = document.createElement('div');
      closingCard.className = 'reportComposerSectionCard';
      closingCard.id = 'reportComposerSection-closing';

      var cardTitle = document.createElement('div');
      cardTitle.className = 'reportComposerSectionCardTitle';

      var titleLabel = document.createElement('label');
      titleLabel.className = 'reportComposerOrderCheckLabel';
      var titleInput = document.createElement('input');
      titleInput.type = 'checkbox';
      titleInput.id = 'reportComposerCardClosing';
      titleInput.checked = true;
      titleInput.dataset.reportDomain = 'closing';
      titleInput.addEventListener('change', function () {
        setSectionNarrative('closing', titleInput.checked, null);
        renderComposerView(host);
      });
      var titleSpan = document.createElement('span');
      titleSpan.textContent = 'Closing & Next Steps';
      titleLabel.appendChild(titleInput);
      titleLabel.appendChild(titleSpan);
      cardTitle.appendChild(titleLabel);

      closingCard.appendChild(cardTitle);

      // Closing textarea
      var closingLabel = document.createElement('label');
      closingLabel.className = 'reportComposerFieldLabel';
      closingLabel.setAttribute('for', 'reportComposerNarrativeClosing');
      closingLabel.textContent = 'Closing text';
      var closingTextarea = document.createElement('textarea');
      closingTextarea.id = 'reportComposerNarrativeClosing';
      closingTextarea.className = 'reportComposerNarrativeText';
      closingTextarea.value = narrativeConfig.closing.text || '';
      closingTextarea.addEventListener('input', function () {
        setSectionNarrative('closing', true, closingTextarea.value, false);
      });
      closingCard.appendChild(closingLabel);
      closingCard.appendChild(closingTextarea);

      sectionCards.push(closingCard);
    } else {
      // Domain sections: Projects, Tasks, Notes
      var domain = id;
      var sectionConfig = state.config.sections && state.config.sections[domain] || {};
      var periodOverride = sectionConfig.periodOverride || null;
      var effectivePeriod = periodOverride || state.config.period;
      var effectiveNorm = normalizePeriod(effectivePeriod.startDate, effectivePeriod.endDate);

      var sectionProjection = buildEligibilityProjection(
        typeof globalThis !== 'undefined' && globalThis.WORKSPACE_INDEX_STATE ? globalThis.WORKSPACE_INDEX_STATE : null,
        state,
        effectivePeriod
      );
      var records = domain === 'projects' ? sectionProjection.projects :
                   domain === 'tasks' ? sectionProjection.tasks :
                   sectionProjection.notes;
      var selectedIds = domain === 'projects' ? state.selection.projectIds :
                       domain === 'tasks' ? state.selection.taskIds :
                       state.selection.notePaths;
      var selCount = selectedIds.length;

      var sectionCard = document.createElement('div');
      sectionCard.className = 'reportComposerSectionCard';
      sectionCard.id = 'reportComposerSection-' + domain;

      var cardTitle = document.createElement('div');
      cardTitle.className = 'reportComposerSectionCardTitle';

      var titleLabel = document.createElement('label');
      titleLabel.className = 'reportComposerOrderCheckLabel';
      var titleInput = document.createElement('input');
      titleInput.type = 'checkbox';
      titleInput.id = 'reportComposerCard' + domain.charAt(0).toUpperCase() + domain.slice(1);
      titleInput.checked = true;
      titleInput.dataset.reportDomain = domain;
      titleInput.addEventListener('change', function () {
        setDomain(domain, titleInput.checked);
        renderComposerView(host);
      });
      var parkedCount = sectionProjection.parked ? sectionProjection.parked[domain] : 0;
      var visibleSelCount = selCount - parkedCount;
      var titleSpan = document.createElement('span');
      titleSpan.textContent = domain.charAt(0).toUpperCase() + domain.slice(1) + ' (' + records.length + (visibleSelCount ? ', ' + visibleSelCount + ' selected' : '') + ')';
      titleLabel.appendChild(titleInput);
      titleLabel.appendChild(titleSpan);
      cardTitle.appendChild(titleLabel);

      if (periodOverride) {
        var badge = document.createElement('span');
        badge.className = 'reportComposerPeriodBadge';
        badge.textContent = (periodOverride.startDate || '—') + ' → ' + (periodOverride.endDate || '—');
        badge.style.marginLeft = '8px';
        badge.style.fontSize = '11px';
        badge.style.color = 'var(--muted, #888)';
        cardTitle.appendChild(badge);
      }

      r2AppendSectionTools(cardTitle, domain, host);
      sectionCard.appendChild(cardTitle);

      // Parked count line + Clear button (only when parked count > 0)
      var parkedCountUI = sectionProjection.parked ? sectionProjection.parked[domain] : 0;
      if (parkedCountUI > 0) {
        var parkedLine = document.createElement('div');
        parkedLine.className = 'reportComposerSectionParkedInfo';
        parkedLine.style.marginLeft = '8px';
        parkedLine.style.color = 'var(--muted, #888)';
        var domainSingular = domain === 'projects' ? 'project' : (domain === 'tasks' ? 'task' : 'note');
        parkedLine.textContent = parkedCountUI + ' selected ' + domainSingular + ' outside this period · kept for later';
        var clearBtn = document.createElement('button');
        clearBtn.type = 'button';
        clearBtn.className = 'reportComposerClearButton';
        clearBtn.dataset.reportAction = 'clear-parked-' + domain;
        clearBtn.textContent = 'Clear';
        clearBtn.addEventListener('click', function () {
          // Remove only the parked IDs of this domain from state.selection.
          var eligibleSet = sectionProjection[domain === 'projects' ? 'projects' :
                              domain === 'tasks' ? 'tasks' : 'notes'];
          var eligibleIdSet = new Set(eligibleSet.map(function (r) { return r.id != null ? r.id : r.path; }));
          var currentSelection = state.selection;
          if (domain === 'projects') {
            currentSelection.projectIds = Array.from(currentSelection.projectIds.filter(function (id) { return eligibleIdSet.has(id); }));
          } else if (domain === 'tasks') {
            currentSelection.taskIds = Array.from(currentSelection.taskIds.filter(function (id) { return eligibleIdSet.has(id); }));
          } else if (domain === 'notes') {
            currentSelection.notePaths = Array.from(currentSelection.notePaths.filter(function (path) { return eligibleIdSet.has(path); }));
          }
          state = Object.freeze(Object.assign({}, state, { selection: Object.assign({}, currentSelection) }));
          renderComposerView();
        });
        parkedLine.appendChild(clearBtn);
        sectionCard.appendChild(parkedLine);
      }

      // Per-section bulk selection
      var bulkActions = document.createElement('div');
      bulkActions.className = 'reportComposerSectionBulkActions';
      ['Select all', 'Deselect all'].forEach(function (labelText) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'reportComposerSectionBulkButton';
        btn.textContent = labelText;
        var selectAll = labelText.indexOf('Select') === 0;
        btn.addEventListener('click', function () {
          var allRecordIds = records.map(function (r) {
            return domain === 'projects' ? r.id : domain === 'tasks' ? r.id : r.path;
          });
          if (selectAll) {
            allRecordIds.forEach(function (id) {
              if (!selectedIds.includes(id)) selectedIds.push(id);
            });
          } else {
            allRecordIds.forEach(function (id) {
              var idx = selectedIds.indexOf(id);
              if (idx >= 0) selectedIds.splice(idx, 1);
            });
          }
          renderComposerView(host);
        });
        bulkActions.appendChild(btn);
      });
      sectionCard.appendChild(bulkActions);

      // Build table using helper function
      var tableWrapper = buildSectionRecordTable(domain, records, selectedIds, host);
      sectionCard.appendChild(tableWrapper);

      // useGlobal checkbox and custom period inputs
      var useGlobalLabel = document.createElement('label');
      useGlobalLabel.className = 'reportComposerUseGlobal';
      var useGlobalInput = document.createElement('input');
      useGlobalInput.type = 'checkbox';
      useGlobalInput.checked = sectionConfig.periodOverride === null;
      useGlobalInput.addEventListener('change', function () {
        if (useGlobalInput.checked) {
          setSectionPeriod(domain, null, null);
        } else {
          var cur = effectivePeriod;
          setSectionPeriod(domain, cur.startDate || '', cur.endDate || '');
        }
        renderComposerView(host);
      });
      var useGlobalText = document.createTextNode(' Use global period');
      useGlobalLabel.appendChild(useGlobalInput);
      useGlobalLabel.appendChild(useGlobalText);
      cardTitle.appendChild(useGlobalLabel);

      if (sectionConfig.periodOverride !== null) {
        var customPeriodInputs = document.createElement('div');
        customPeriodInputs.className = 'reportComposerCustomPeriod';

        var cStartLabel = document.createElement('label');
        cStartLabel.className = 'reportComposerFieldLabel';
        cStartLabel.setAttribute('for', 'reportComposerSectionPeriodStart' + domain.charAt(0).toUpperCase() + domain.slice(1));
        cStartLabel.textContent = 'Start date';
        var cStartInput = document.createElement('input');
        cStartInput.type = 'date';
        cStartInput.id = 'reportComposerSectionPeriodStart' + domain.charAt(0).toUpperCase() + domain.slice(1);
        cStartInput.className = 'reportComposerPeriodInput';
        cStartInput.value = effectivePeriod.startDate || '';
        cStartInput.addEventListener('change', function () {
          setSectionPeriod(domain, cStartInput.value || null, cEndInput.value || null);
          renderComposerView(host);
        });
        var cEndLabel = document.createElement('label');
        cEndLabel.className = 'reportComposerFieldLabel';
        cEndLabel.setAttribute('for', 'reportComposerSectionPeriodEnd' + domain.charAt(0).toUpperCase() + domain.slice(1));
        cEndLabel.textContent = 'End date';
        var cEndInput = document.createElement('input');
        cEndInput.type = 'date';
        cEndInput.id = 'reportComposerSectionPeriodEnd' + domain.charAt(0).toUpperCase() + domain.slice(1);
        cEndInput.className = 'reportComposerPeriodInput';
        cEndInput.value = effectivePeriod.endDate || '';
        cEndInput.addEventListener('change', function () {
          setSectionPeriod(domain, cStartInput.value || null, cEndInput.value || null);
          renderComposerView(host);
        });
        customPeriodInputs.appendChild(cStartLabel);
        customPeriodInputs.appendChild(cStartInput);
        customPeriodInputs.appendChild(cEndLabel);
        customPeriodInputs.appendChild(cEndInput);
        sectionCard.appendChild(customPeriodInputs);
      }

      sectionCards.push(sectionCard);
    }
  });

  // --- Build the layout ---
  // Configure text size state (session-local, independent from Reader)
  function getConfigureFontSizeIdx() {
    try {
      var raw = localStorage.getItem('mme-report-configure-font-size');
      if (raw !== null) {
        var v = Number(raw);
        if (!isNaN(v)) {
          var i = CONFIGURE_FONT_SIZES.indexOf(v);
          if (i >= 0) return i;
        }
      }
    } catch (e) {}
    return CONFIGURE_FONT_SIZE_DEFAULT_IDX;
  }
  function getConfigureFontSize() {
    return CONFIGURE_FONT_SIZES[getConfigureFontSizeIdx()];
  }
  function getConfigureFontSizePercent() {
    return Math.round(getConfigureFontSize() * 100);
  }
  function setConfigureFontSize(idx) {
    if (idx < 0) idx = 0;
    if (idx >= CONFIGURE_FONT_SIZES.length) idx = CONFIGURE_FONT_SIZES.length - 1;
    try {
      localStorage.setItem('mme-report-configure-font-size', String(CONFIGURE_FONT_SIZES[idx]));
    } catch (e) {}
    return idx;
  }
  function adjustConfigureFontSize(delta) {
    var idx = getConfigureFontSizeIdx() + delta;
    return setConfigureFontSize(idx);
  }

  // Apply Configure content zoom (scales only the content column, not toolbar).
  function applyConfigureZoom() {
    applyReportContentZoom(view, '.reportComposerContentCol', '.reportComposerZoomVal', getConfigureFontSize());
  }

  var CONFIGURE_FONT_SIZES = [0.75, 0.875, 1, 1.125, 1.25, 1.375, 1.5];
  var CONFIGURE_FONT_SIZE_DEFAULT_IDX = 2; // 1.0

  // --- Build the layout ---
  var stickyHeaderHtml = '<div class="reportComposerHeader">' +
    '<div class="reportComposerHeaderLeft">' +
    '<button type="button" class="reportComposerBackButton" data-report-action="composer-back-to-workspace">← Back to Workspace</button>' +
    '<span class="reportComposerTitle">Report Composer</span>' +
    '</div>' +
    '<div class="reportComposerZoom" aria-label="Report Zoom">' +
    '  <button type="button" class="reportComposerZoomBtn" data-action="configure-zoom-decrease" aria-label="Zoom out">−</button>' +
    '  <span class="reportComposerZoomVal" aria-live="polite">' + getConfigureFontSizePercent() + '%</span>' +
    '  <button type="button" class="reportComposerZoomBtn" data-action="configure-zoom-increase" aria-label="Zoom in">+</button>' +
    '  <button type="button" class="reportComposerZoomBtn" data-action="configure-zoom-reset" aria-label="Reset zoom">Reset</button>' +
    '</div>' +
    '</div>';

  var gridHtml = '<div class="reportComposerGrid">' +
    '<nav class="reportComposerNavigator"></nav>' +
    '<div class="reportComposerContentCol"></div>' +
    '</div>';

  var layoutHtml = '<div class="reportComposerLayout">' +
    stickyHeaderHtml +
    gridHtml +
    '</div>';

  container.innerHTML = layoutHtml;

  var view = container.querySelector('.reportComposerLayout');
  var header = view.querySelector('.reportComposerHeader');
  var backBtn = header.querySelector('.reportComposerBackButton');
  if (backBtn) {
    backBtn.addEventListener('click', function () { returnToWorkspace(); });
  }
  // Configure font size controls
  var zoomDecBtn = header.querySelector('[data-action="configure-zoom-decrease"]');
  if (zoomDecBtn) zoomDecBtn.addEventListener('click', function () {
    adjustConfigureFontSize(-1);
    applyConfigureZoom();
  });
  var zoomIncBtn = header.querySelector('[data-action="configure-zoom-increase"]');
  if (zoomIncBtn) zoomIncBtn.addEventListener('click', function () {
    adjustConfigureFontSize(1);
    applyConfigureZoom();
  });
  var zoomResetBtn = header.querySelector('[data-action="configure-zoom-reset"]');
  if (zoomResetBtn) zoomResetBtn.addEventListener('click', function () {
    setConfigureFontSize(CONFIGURE_FONT_SIZE_DEFAULT_IDX);
    applyConfigureZoom();
  });

  var navigatorEl = view.querySelector('.reportComposerNavigator');
  // navigatorHtml already includes <nav class="wsIndexNavigator">, replace the entire navigator element
  navigatorEl.outerHTML = navigatorHtml;
  navigatorEl = view.querySelector('.wsIndexNavigator');

  var contentColEl = view.querySelector('.reportComposerContentCol');
  var gridEl = view.querySelector('.reportComposerGrid');

  // Wrap Global Period and Sections and Order cards in settings wrapper for side-by-side layout
  var settingsWrapper = document.createElement('div');
  settingsWrapper.className = 'reportComposerSettingsWrapper';
  settingsWrapper.appendChild(periodCard);
  settingsWrapper.appendChild(sectionsCard);
  contentColEl.appendChild(settingsWrapper);

  sectionCards.forEach(function (card) {
    contentColEl.appendChild(card);
  });
  applyConfigureZoom();

  // Action area (outside scrolling content) - Generate Report button and count bar
  var actions = document.createElement('div');
  actions.className = 'reportComposerActions';
  view.appendChild(actions);

  var countBar = document.createElement('div');
  countBar.className = 'reportComposerCountBar';
  countBar.setAttribute('role', 'status');
  countBar.setAttribute('aria-live', 'polite');
  countBar.textContent =
    'Projects ' + (state.selection.projectIds.length - (projection.parked ? projection.parked.projects : 0)) +
    ' · Tasks ' + (state.selection.taskIds.length - (projection.parked ? projection.parked.tasks : 0)) +
    ' · Notes ' + (state.selection.notePaths.length - (projection.parked ? projection.parked.notes : 0));
  actions.appendChild(countBar);

  var totalVisibleSelected = state.selection.projectIds.length -
                          (projection.parked ? projection.parked.projects : 0) +
                      state.selection.taskIds.length -
                          (projection.parked ? projection.parked.tasks : 0) +
                      state.selection.notePaths.length -
                          (projection.parked ? projection.parked.notes : 0);
  var canGenerate = projection.periodValid &&
                    projection.workspaceAvailable &&
                    projection.indexReady &&
                    totalVisibleSelected > 0;
  var genDiv = document.createElement('div');
  genDiv.className = 'reportComposerBuildRow';
  var genBtn = document.createElement('button');
  genBtn.type = 'button';
  genBtn.className = 'reportComposerBuildButton reportComposerGenerateButton';
  genBtn.setAttribute('data-report-action', 'composer-generate-report');
  genBtn.textContent = 'Generate Report';
  genBtn.disabled = !canGenerate;
  if (!canGenerate) {
    if (!projection.periodValid) genBtn.title = periodNorm.error || 'Invalid period';
    else if (!projection.workspaceAvailable) genBtn.title = 'Open a Workspace to compose a Report';
    else if (!projection.indexReady) genBtn.title = 'Preparing Workspace records…';
    else genBtn.title = 'Select at least one record before generating';
  }
  genBtn.addEventListener('click', function () {
    var genResult = generateReport();
    if (genResult.ok) {
      renderComposerView(host);
    } else {
      logComposer('Generate failed: ' + (genResult.error || 'unknown error'));
      var err = document.createElement('div');
      err.className = 'reportComposerGenerateError';
      err.textContent = 'Generate failed: ' + (genResult.error || 'unknown error');
      actions.appendChild(err);
    }
  });
  genDiv.appendChild(genBtn);
  actions.appendChild(genDiv);

  var ariaDiv = document.createElement('div');
  ariaDiv.setAttribute('aria-live', 'polite');
  ariaDiv.className = 'reportComposerAria';
  ariaDiv.hidden = true;
  var msgs = [];
  if (periodNorm.status === 'invalid') msgs.push(periodNorm.error);
  projection.diagnostics.forEach(function (d) { if (d.level === 'warn') msgs.push(d.detail); });
  if (msgs.length) {
    ariaDiv.hidden = false;
    ariaDiv.textContent = msgs.join('  |  ');
  }
  view.appendChild(ariaDiv);

  navigatorEl.addEventListener('click', function (e) {
    var link = e.target.closest('.wsIndexNavLink');
    if (link) {
      e.preventDefault();
      var targetId = link.getAttribute('href');
      if (targetId && targetId.startsWith('#')) {
        var target = contentColEl.querySelector(targetId);
        if (target) {
          target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }
    }
  });

  if (contentColScrollTop !== undefined) {
    var newBody = view.querySelector('.reportComposerContentCol');
    if (newBody) newBody.scrollTop = contentColScrollTop;
  }
  // Restore individual section list scroll positions
  Object.keys(listScrollTops).forEach(function (listId) {
    var list = view.querySelector('#' + listId);
    if (list) list.scrollTop = listScrollTops[listId];
  });
}

function open() {
  const host = getComposerHost();
  if (host && typeof host.switchTo === 'function') {
    host.switchTo('report-composer', { reason: 'open report composer' });
  }
  logComposer('Expanded Report opened');
  return getState();
}

function returnToWorkspace() {
  // Always ensure the Report Composer UI is hidden, even if the workspace
  // switch returns NOOP (e.g. Journal already active). The host switch may
  // noop if Journal is already active, but the Report Composer UI must be
  // explicitly hidden because its visibility is controlled by the
  // report-composer-active class, not by the workspace state alone.
  composerDeactivate();
  if (globalThis.MME_TOPBAR?.clearReturnTargetAndPill) globalThis.MME_TOPBAR.clearReturnTargetAndPill();

  const host = getComposerHost();
  if (host && typeof host.switchTo === 'function') {
    try {
      const result = host.switchTo('journal', { reason: 'composer return to workspace' });
      if (result && typeof result.then === 'function') {
        result.then(function (r) {
          logComposer('Expanded Report closed, switch result: ' + (r && r.status ? r.status : 'unknown'));
          var TB = globalThis.MME_TOPBAR;
          if (TB && typeof TB.refresh === 'function') TB.refresh();
        }).catch(function (e) {
          logComposer('Expanded Report close failed: ' + (e && e.message ? e.message : e));
        });
        return;
      }
    } catch (e) {
      logComposer('Expanded Report close threw: ' + (e && e.message ? e.message : e));
    }
  }
  logComposer('Expanded Report closed');
  return getState();
}

function render(host) {
  renderComposerView(host);
  return getState();
}

function refresh() {
  const container = getComposerContainer();
  if (container && !container.hidden) {
    renderComposerView(container);
  }
  return getState();
}


function reset() {
  resetState();
  resetDefaultSelection();
  renderComposerView();
  return getState();
}

function getState() {
  var snapshot = {
    config: {
      period: {
        startDate: state.config.period.startDate,
        endDate: state.config.period.endDate,
        inclusive: state.config.period.inclusive,
        presetId: state.config.period.presetId,
      },
      includedDomains: {
        projects: state.config.includedDomains.projects,
        tasks: state.config.includedDomains.tasks,
        notes: state.config.includedDomains.notes,
      },
      sections: {
        projects: {
          enabled: state.config.sections.projects.enabled,
          periodOverride: state.config.sections.projects.periodOverride
            ? Object.assign({}, state.config.sections.projects.periodOverride)
            : null,
          initialView: state.config.sections.projects.initialView,
          groupBy: state.config.sections.projects.groupBy,
          sortBy: state.config.sections.projects.sortBy,
        },
        tasks: {
          enabled: state.config.sections.tasks.enabled,
          periodOverride: state.config.sections.tasks.periodOverride
            ? Object.assign({}, state.config.sections.tasks.periodOverride)
            : null,
          initialView: state.config.sections.tasks.initialView,
          groupBy: state.config.sections.tasks.groupBy,
          sortBy: state.config.sections.tasks.sortBy,
        },
        notes: {
          enabled: state.config.sections.notes.enabled,
          periodOverride: state.config.sections.notes.periodOverride
            ? Object.assign({}, state.config.sections.notes.periodOverride)
            : null,
          initialView: state.config.sections.notes.initialView,
          groupBy: state.config.sections.notes.groupBy,
          sortBy: state.config.sections.notes.sortBy,
        },
      },
      sectionOrder: [...state.config.sectionOrder],
      narrative: {
        summary: {
          enabled: state.config.narrative.summary.enabled,
          text: state.config.narrative.summary.text
        },
        closing: {
          enabled: state.config.narrative.closing.enabled,
          text: state.config.narrative.closing.text
        }
      },
    },
    selection: {
      projectIds: [...state.selection.projectIds],
      taskIds: [...state.selection.taskIds],
      notePaths: [...state.selection.notePaths],
    },
    workflow: { step: state.workflow.step },
    projection: {
      eligibleProjectIds: [...state.projection.eligibleProjectIds],
      eligibleTaskIds: [...state.projection.eligibleTaskIds],
      eligibleNotePaths: [...state.projection.eligibleNotePaths],
      diagnostics: [...state.projection.diagnostics],
    },
  };
  return Object.freeze(snapshot);
}

function setPeriod(startDate, endDate, presetId) {
  var norm = normalizePeriod(startDate, endDate);
  var newPresetId = presetId || (norm.startDate && norm.endDate ? 'custom' : '');
  state = Object.freeze(Object.assign({}, state, {
    config: Object.assign({}, state.config, {
      period: {
        startDate: norm.startDate,
        endDate: norm.endDate,
        inclusive: true,
        presetId: newPresetId
      }
    })
  }));
  sharedConfigRevision += 1;
  // Defaults apply once (first valid period); changing the period recomputes
  // eligibility but keeps still-valid user choices and does not auto-recheck
  // manually excluded records.
  logComposer('global period start=' + norm.startDate + ' end=' + norm.endDate + ' status=' + norm.status + ' preset=' + newPresetId);
  renderComposerView();
  // Sync Sidebar period controls to match Composer's current period
  try {
    if (typeof globalThis !== 'undefined' && typeof globalThis.__mme_report_sync_sidebar === 'function') {
      globalThis.__mme_report_sync_sidebar();
    }
  } catch (e) {}
  return getState();
}

function setDomain(domain, included) {
  logComposer('domain ' + domain + ' enabled=' + included);
  state = Object.freeze(Object.assign({}, state, {
    config: Object.assign({}, state.config, {
      includedDomains: Object.assign({}, state.config.includedDomains, { [domain]: included }),
      sections: Object.assign({}, state.config.sections, {
        [domain]: Object.assign({}, state.config.sections[domain], { enabled: included })
      })
    })
  }));
  sharedConfigRevision += 1;
  globalThis.__mme_report_sync_sidebar?.();
  renderComposerView();
  return getState();
}

// Set a per-section period override. null means inherit the global period.
// An incomplete override stays incomplete; it never falls back silently.
function setSectionPeriod(domain, startDate, endDate) {
  var norm = normalizePeriod(startDate, endDate);
  var override;
  if (startDate === null && endDate === null) {
    // Explicit request to inherit the global period.
    override = null;
  } else {
    // Custom period mode for this section: a partial range stays custom and
    // incomplete and never silently inherits the global period.
    override = {
      startDate: norm.startDate || '',
      endDate: norm.endDate || '',
      inclusive: true
    };
  }
  state = Object.freeze(Object.assign({}, state, {
    config: Object.assign({}, state.config, {
      sections: Object.assign({}, state.config.sections, {
        [domain]: Object.assign({}, state.config.sections[domain], { periodOverride: override })
      })
    })
  }));
  var effective = override || state.config.period;
  var origin = override === null ? 'global' : 'custom';
  logComposer('section ' + domain + ' period origin=' + origin + ' start=' + (effective.startDate || '—') + ' end=' + (effective.endDate || '—'));
  renderComposerView();
  return getState();
}

function setRecordSelected(id, domain, selected) {
  if (domain === 'projects') {
    var pidSet = new Set(state.selection.projectIds);
    if (selected) pidSet.add(id); else pidSet.delete(id);
    state = Object.freeze(Object.assign({}, state, {
      selection: Object.assign({}, state.selection, { projectIds: Array.from(pidSet) })
    }));
  } else if (domain === 'tasks') {
    var tidSet = new Set(state.selection.taskIds);
    if (selected) tidSet.add(id); else tidSet.delete(id);
    state = Object.freeze(Object.assign({}, state, {
      selection: Object.assign({}, state.selection, { taskIds: Array.from(tidSet) })
    }));
  } else if (domain === 'notes') {
    var npathSet = new Set(state.selection.notePaths);
    if (selected) npathSet.add(id); else npathSet.delete(id);
    state = Object.freeze(Object.assign({}, state, {
      selection: Object.assign({}, state.selection, { notePaths: Array.from(npathSet) })
    }));
  }
  renderComposerView();
  return getState();
}

// Define a ordem completa das seções do relatório.
function setSectionOrder(order) {
  state = Object.freeze(Object.assign({}, state, {
    config: Object.assign({}, state.config, {
      sectionOrder: normalizeReportOrder(order)
    })
  }));
  sharedConfigRevision += 1;
  renderComposerView();
  return getState();
}

// Move uma seção configurável uma posição (step=-1 sobe, step=1 desce).
// Summary e Closing nunca se movem; apenas Projects/Tasks/Notes.
// Encapsula a normalização para ser usado pelo Composer e pelo Sidebar.
function moveSectionOrder(id, step) {
  if (step !== -1 && step !== 1) return getState();
  if (REPORT_MOVABLE_SECTIONS.indexOf(id) < 0) return getState();
  var order = state.config.sectionOrder || REPORT_SECTION_ORDER;
  var newOrder = moveReportSection(order, id, step);
  var result = setSectionOrder(newOrder);
  // Sincroniza a Sidebar para refletir a nova ordem nas linhas visíveis
  if (typeof globalThis !== 'undefined' &&
      typeof globalThis.__mme_report_sync_sidebar === 'function') {
    globalThis.__mme_report_sync_sidebar();
  }
  return result;
}

// Habilita/desabilita todas as seções de uma vez (Summary, Projects, Tasks,
// Notes, Closing). Não é "selecionar todos os registros": afeta os cinco flags
// de seção. Uma única mutação de estado e um único render; os checks das duas
// telas refletem o estado canônico depois (via __mme_report_sync_sidebar).
function setSectionsEnabled(flags) {
  if (!flags || typeof flags !== 'object') return getState();
  var narrative = Object.assign({}, state.config.narrative);
  if (flags.summary !== undefined) narrative.summary.enabled = Boolean(flags.summary);
  if (flags.closing !== undefined) narrative.closing.enabled = Boolean(flags.closing);
  var sections = Object.assign({}, state.config.sections);
  var included = Object.assign({}, state.config.includedDomains);
  REPORT_MOVABLE_SECTIONS.forEach(function (domain) {
    if (flags[domain] !== undefined) {
      var enabled = Boolean(flags[domain]);
      sections[domain] = Object.assign({}, sections[domain], { enabled: enabled });
      included[domain] = enabled;
    }
  });
  state = Object.freeze(Object.assign({}, state, {
    config: Object.assign({}, state.config, {
      narrative: narrative,
      sections: sections,
      includedDomains: included
    })
  }));
  sharedConfigRevision += 1;
  renderComposerView();
  // Sincroniza os checks do painel Sidebar, se montado (mesma fonte canônica).
  if (typeof globalThis !== 'undefined' &&
      typeof globalThis.__mme_report_sync_sidebar === 'function') {
    globalThis.__mme_report_sync_sidebar();
  }
  return getState();
}

// Define enabled/texto de um bloco narrativo (summary ou closing).
// Alternar enabled NÃO substitui o texto atual por ''; o texto pré-existente
// é preservado quando o parâmetro text é omitido.
function setSectionNarrative(sectionId, enabled, text, shouldRender) {
  if (!REPORT_SECTION_ORDER.includes(sectionId)) return getState();
  var narrative = Object.assign({}, state.config.narrative);
  if (!(sectionId in narrative)) narrative[sectionId] = { enabled: false, text: '' };
  var current = narrative[sectionId];
  narrative[sectionId] = {
    enabled: Boolean(enabled),
    text: text != null ? String(text) : current.text
  };
  state = Object.freeze(Object.assign({}, state, {
    config: Object.assign({}, state.config, { narrative: narrative })
  }));
  sharedConfigRevision += 1;
  // Mudanças só de texto (digitar nos campos) não recriam o DOM: preservam
  // o textarea ativo, o cursor, a seleção e o IME do teclado móvel.
  if (shouldRender !== false) {
    globalThis.__mme_report_sync_sidebar?.();
    renderComposerView();
  }
  return getState();
}

function selectEligible(domain) {
  var projection = buildEligibilityProjection(
    typeof globalThis !== 'undefined' && globalThis.WORKSPACE_INDEX_STATE ? globalThis.WORKSPACE_INDEX_STATE : null,
    state
  );
  var ids = [];
  if (domain === 'projects') ids = projection.projects.map(function (p) { return p.id; });
  else if (domain === 'tasks') ids = projection.tasks.map(function (t) { return t.id; });
  else if (domain === 'notes') ids = projection.notes.map(function (n) { return n.path; });

  var currentSet = new Set(domain === 'projects' ? state.selection.projectIds :
                          domain === 'tasks' ? state.selection.taskIds :
                          state.selection.notePaths);
  ids.forEach(function (id) { currentSet.add(id); });

  if (domain === 'projects') {
    state = Object.freeze(Object.assign({}, state, {
      selection: Object.assign({}, state.selection, { projectIds: Array.from(currentSet) })
    }));
  } else if (domain === 'tasks') {
    state = Object.freeze(Object.assign({}, state, {
      selection: Object.assign({}, state.selection, { taskIds: Array.from(currentSet) })
    }));
  } else if (domain === 'notes') {
    state = Object.freeze(Object.assign({}, state, {
      selection: Object.assign({}, state.selection, { notePaths: Array.from(currentSet) })
    }));
  }
  renderComposerView();
  return getState();
}

function clearSelection(domain) {
  if (domain === 'projects') {
    state = Object.freeze(Object.assign({}, state, {
      selection: Object.assign({}, state.selection, { projectIds: [] })
    }));
  } else if (domain === 'tasks') {
    state = Object.freeze(Object.assign({}, state, {
      selection: Object.assign({}, state.selection, { taskIds: [] })
    }));
  } else if (domain === 'notes') {
    state = Object.freeze(Object.assign({}, state, {
      selection: Object.assign({}, state.selection, { notePaths: [] })
    }));
  }
  renderComposerView();
  return getState();
}

function buildSelection() {
  var period = state.config.period;
  if (!period.startDate || !period.endDate) {
    return { valid: false, error: 'Start date must be on or before End date.' };
  }
  if (period.startDate > period.endDate) {
    return { valid: false, error: 'Start date must be on or before End date.' };
  }
  var hasSelection =
    state.selection.projectIds.length > 0 ||
    state.selection.taskIds.length > 0 ||
    state.selection.notePaths.length > 0;
  if (!hasSelection) {
    return { valid: false, error: 'Select at least one record before building.' };
  }
  // Transition to review state when a valid selection exists.
  state = Object.freeze(Object.assign({}, state, {
    workflow: { step: 'review' },
  }));
  var totalSelected =
    state.selection.projectIds.length +
    state.selection.taskIds.length +
    state.selection.notePaths.length;
  logComposer('Review built — ' + totalSelected + ' record(s) selected');
  return {
    valid: true,
    period: { startDate: period.startDate, endDate: period.endDate, inclusive: period.inclusive },
    includedDomains: {
      projects: state.config.includedDomains.projects,
      tasks: state.config.includedDomains.tasks,
      notes: state.config.includedDomains.notes
    },
    selectedProjectIds: [...state.selection.projectIds],
    selectedTaskIds: [...state.selection.taskIds],
    selectedNotePaths: [...state.selection.notePaths],
    eligibleCounts: {
      projects: state.projection.eligibleProjectIds ? state.projection.eligibleProjectIds.length : 0,
      tasks: state.projection.eligibleTaskIds ? state.projection.eligibleTaskIds.length : 0,
      notes: state.projection.eligibleNotePaths ? state.projection.eligibleNotePaths.length : 0
    },
    selectedCounts: {
      projects: state.selection.projectIds.length,
      tasks: state.selection.taskIds.length,
      notes: state.selection.notePaths.length
    },
    diagnostics: state.projection.diagnostics || [],
    sourceTraceability: {
      projects: [],
      tasks: [],
      notes: []
    },
    workflowStep: 'review'
  };
}

// =========================================================================
// Generate Report — builds an in-memory Markdown draft from the reviewed
// selection only. No file writes, no Save, no editor replacement.
// =========================================================================

function getDictionaryModule() {
  return (
    (typeof globalThis !== 'undefined' && globalThis.MME_REPORT_DICTIONARY) ||
    (typeof window !== 'undefined' && window.MME_REPORT_DICTIONARY) ||
    null
  );
}

function getGeneratorModule() {
  return (
    (typeof globalThis !== 'undefined' && globalThis.MME_QUICK_REPORT) ||
    (typeof window !== 'undefined' && window.MME_QUICK_REPORT) ||
    null
  );
}

// Format a project value cell: named currency subtotal, bare number without
// currency, or em dash for a missing (non-finite) value. A real zero is
// valid; a missing value is not zero.
function formatProjectValue(p) {
  if (!Number.isFinite(p.value)) return '—';
  var num = p.value.toLocaleString('en-US');
  var c = String(p.currency || '').trim();
  if (!c) return num + ' · no currency';
  return c + ' ' + num;
}

function generateReport() {
  var result = buildSelection();
  if (!result.valid) {
    return { ok: false, error: result.error || 'Cannot generate report.' };
  }

  var dict = getDictionaryModule();
  if (!dict || typeof dict.buildReportDictionary !== 'function') {
    return { ok: false, error: 'dictionary-module-unavailable' };
  }
  if (typeof dict.calculateProjectTotals !== 'function') {
    return { ok: false, error: 'dictionary-totals-unavailable' };
  }

  var indexState =
    typeof globalThis !== 'undefined' && globalThis.WORKSPACE_INDEX_STATE
      ? globalThis.WORKSPACE_INDEX_STATE
      : null;
  if (!indexState || indexState.ready !== true) {
    return { ok: false, error: 'index-not-ready' };
  }

  var sections = state.config.sections || {};
  var includedDomains = state.config.includedDomains || {};
  var globalPeriod = state.config.period;

  // Per-section effective periods (same as Review): section override wins,
  // otherwise the global period. A selected record inside a section override
  // but outside the global period must survive generation.
  var projectPeriod = (sections.projects && sections.projects.periodOverride) || globalPeriod;
  var taskPeriod = (sections.tasks && sections.tasks.periodOverride) || globalPeriod;
  var notePeriod = (sections.notes && sections.notes.periodOverride) || globalPeriod;

  var projectProjection = buildEligibilityProjection(indexState, state, projectPeriod);
  var taskProjection = buildEligibilityProjection(indexState, state, taskPeriod);
  var noteProjection = buildEligibilityProjection(indexState, state, notePeriod);

  // Staleness replaced by parked handling: selected IDs that are not
  // eligible under their section's effective period are parked (kept in
  // state.selection) and are filtered out of the result IDs used for
  // generation. Log once that parked selections were ignored.
  if (includedDomains.projects) {
    var eligibleProjectSet = new Set(projectProjection.projects.map(function (p) { return p.id; }));
    result.selectedProjectIds = result.selectedProjectIds.filter(function (id) { return eligibleProjectSet.has(id); });
  }
  if (includedDomains.tasks) {
    var eligibleTaskSet = new Set(taskProjection.tasks.map(function (t) { return t.id; }));
    result.selectedTaskIds = result.selectedTaskIds.filter(function (id) { return eligibleTaskSet.has(id); });
  }
  if (includedDomains.notes) {
    var eligibleNoteSet = new Set(noteProjection.notes.map(function (n) { return n.path; }));
    result.selectedNotePaths = result.selectedNotePaths.filter(function (path) { return eligibleNoteSet.has(path); });
  }
  var parkedP = projectProjection.parked ? projectProjection.parked.projects : 0;
  var parkedT = taskProjection.parked ? taskProjection.parked.tasks : 0;
  var parkedN = noteProjection.parked ? noteProjection.parked.notes : 0;
  logComposer('[Report Composer] parked selections ignored — projects=' + parkedP + ' tasks=' + parkedT + ' notes=' + parkedN);
  lastGenerateSelection = { projectIds: result.selectedProjectIds.slice(), taskIds: result.selectedTaskIds.slice(), notePaths: result.selectedNotePaths.slice() };

  // Index full project records by identity for enrichment (value, currency).
  var projectById = new Map();
  var projSerial = 0;
  (indexState.projects || []).forEach(function (p) {
    var pid = p.projectId || p.sourcePath || ('project-' + projSerial);
    projSerial += 1;
    projectById.set(pid, p);
  });

  // --- Project rows: one row per selected project, enriched from index ---
  var projectRows = [];
  if (includedDomains.projects) {
    result.selectedProjectIds.forEach(function (id) {
      var proj = projectProjection.projects.find(function (p) { return p.id === id; });
      var raw = projectById.get(id);
      if (!proj || !raw) return;
      var milestones = [];
      if (proj.periodValues && proj.periodValues.expectedOrder) {
        milestones.push('Order ' + proj.periodValues.expectedOrder.display);
      }
      if (proj.periodValues && proj.periodValues.expectedDelivery) {
        milestones.push('Delivery ' + proj.periodValues.expectedDelivery.display);
      }
      if (proj.periodValues && proj.periodValues.expectedBilling) {
        milestones.push('Billing ' + proj.periodValues.expectedBilling.display);
      }
      projectRows.push({
        id: id,
        name: proj.name,
        stage: proj.stage,
        matchReasons: proj.matchReasons,
        periodValues: proj.periodValues,
        value: raw.value != null ? raw.value : null,
        currency: raw.currency || '',
        sourcePath: proj.sourcePath,
        sourceLine: proj.sourceLine || Number(raw.sourceLine) || 0,
        state: proj.state || raw.state || '',
        created: proj.created || raw.created || '',
        matchingMilestones: milestones
      });
    });
  }

  // Totals from exactly the normalized project rows printed in the body.
  var totalsResult = dict.calculateProjectTotals(projectRows);
  var missingValueCount = projectRows.filter(function (p) {
    return !Number.isFinite(p.value);
  }).length;

  // --- Task rows: one row per selected task, enriched from index ---
  var taskRows = [];
  if (includedDomains.tasks) {
    result.selectedTaskIds.forEach(function (id) {
      var task = taskProjection.tasks.find(function (t) { return t.id === id; });
      if (!task) return;
      taskRows.push({
        id: id,
        text: task.text,
        status: task.status,
        relevantDates: task.relevantDates,
        matchReasons: task.matchReasons,
        sourcePath: task.sourcePath,
        sourceLine: task.sourceLine || 0,
        priority: task.priority || null,
        context: task.context || null
      });
    });
  }

  // --- Note rows: one row per selected note ---
  var noteRows = [];
  if (includedDomains.notes) {
    result.selectedNotePaths.forEach(function (path) {
      var note = noteProjection.notes.find(function (n) { return n.path === path; });
      if (!note) return;
      noteRows.push({
        path: note.path,
        title: note.title,
        documentDate: note.documentDate,
        dateKind: note.dateKind,
        matchReasons: note.matchReasons,
        sourcePath: note.path
      });
    });
  }

  // --- Build compact Markdown ---
  var lines = [];

  // Header + period: always first, outside sectionOrder.
  var periodNorm = normalizePeriod(globalPeriod.startDate, globalPeriod.endDate);
  var periodText = periodNorm.status === 'complete'
    ? periodNorm.startDate + ' to ' + periodNorm.endDate + ' (inclusive)'
    : '—';
  lines.push('# Report');
  lines.push('');
  lines.push('**Period:** ' + periodText);
  lines.push('');

  // Build section body blocks keyed by section id.
  var sectionBody = {};

  // Summary narrative block.
  if (state.config.narrative.summary.enabled && state.config.narrative.summary.text) {
    sectionBody.summary = [];
    sectionBody.summary.push('## Summary');
    sectionBody.summary.push('');
    sectionBody.summary.push(state.config.narrative.summary.text);
    sectionBody.summary.push('');
  }

  // R2: Projects / Tasks / Notes tables + numbered Sources come from the
  // single layout owner (js/report/report-layout.js). Numbers follow the
  // order in which items appear in the report.
  var r2Layout = globalThis.MME_REPORT_LAYOUT;
  var r2Sources = [];
  if (r2Layout && typeof r2Layout.buildSections === 'function') {
    var r2 = r2Layout.buildSections({
      order: normalizeReportOrder(state.config.sectionOrder || REPORT_SECTION_ORDER),
      projects: projectRows,
      tasks: taskRows,
      notes: noteRows,
      layouts: {
        projects: state.config.sections.projects,
        tasks: state.config.sections.tasks,
        notes: state.config.sections.notes
      }
    });
    Object.keys(r2.blocks).forEach(function (k) { sectionBody[k] = r2.blocks[k]; });
    r2Sources = r2.sources;
  } else {
    logComposer('report-layout.js missing; report body sections skipped');
  }

  // Closing narrative block.
  if (state.config.narrative.closing.enabled && state.config.narrative.closing.text) {
    sectionBody.closing = [];
    sectionBody.closing.push('## Closing');
    sectionBody.closing.push('');
    sectionBody.closing.push(state.config.narrative.closing.text);
    sectionBody.closing.push('');
  }

  // Assemble section blocks in configured order. Header + Period already above;
// Sources always last, outside reorder.
  var orderedSectionIds = normalizeReportOrder(state.config.sectionOrder || REPORT_SECTION_ORDER);
  orderedSectionIds.forEach(function (id) {
    if (sectionBody[id]) {
      lines.push.apply(lines, sectionBody[id]);
    }
  });

  // Sources: numbered, always last, outside sectionOrder (R2).
  if (r2Sources.length > 0) lines.push.apply(lines, r2Sources);

  var markdown = lines.join('\n').replace(/\n{3,}/g, '\n\n');
  if (!markdown.endsWith('\n')) markdown += '\n';

  // Persist in Composer session state.
  state = Object.freeze(Object.assign({}, state, {
    workflow: { step: 'generated', source: 'generate' },
    generatedMarkdown: markdown,
    generatedDictionary: {
      projects: { items: projectRows, totalsByCurrency: totalsResult.totals, valuedWithoutCurrencyCount: totalsResult.valuedWithoutCurrencyCount },
      tasks: { open: taskRows },
      notes: noteRows,
      totals: totalsResult.totals,
      valuedWithoutCurrencyCount: totalsResult.valuedWithoutCurrencyCount,
      missingValueCount: missingValueCount,
      reportRange: result.period
    },
    generatedPeriod: result.period,
  }));

  logComposer('Report generated — projects=' + projectRows.length + ' tasks=' + taskRows.length + ' notes=' + noteRows.length);

  return {
    ok: true,
    markdown: markdown,
    dictionary: {
      projects: { items: projectRows, totalsByCurrency: totalsResult.totals, valuedWithoutCurrencyCount: totalsResult.valuedWithoutCurrencyCount },
      tasks: { open: taskRows },
      notes: noteRows,
      totals: totalsResult.totals,
      valuedWithoutCurrencyCount: totalsResult.valuedWithoutCurrencyCount,
      missingValueCount: missingValueCount,
      reportRange: result.period
    },
    period: result.period,
    selectedProjectIds: result.selectedProjectIds.slice(),
    selectedTaskIds: result.selectedTaskIds.slice(),
    selectedNotePaths: result.selectedNotePaths.slice(),
  };
}

// Escape a string for safe insertion into Markdown table cells / inline text.
function escapeMdCell(text) {
  if (!text) return '';
  return String(text).replace(/\|/g, '\\|').replace(/\n/g, ' ').trim();
}

// Inclusion reason for a task row, based on verified fields only.
// Does not claim created/updated unless a field supports that meaning.
function taskInclusionReason(t) {
  var hasCompletedDate = t.relevantDates && t.relevantDates.completedDate;
  var hasDueDate = t.relevantDates && t.relevantDates.dueDate;
  if (hasCompletedDate) return 'Completed in period';
  if (hasDueDate) return 'Open when generated; due before period end';
  return 'Open when generated; no due date';
}

// Fallback display label for a task status not in the normalized set.
function taskStatusFallback(status) {
  if (!status) return 'Unknown status';
  return String(status).charAt(0).toUpperCase() + String(status).slice(1);
}

// =========================================================================
// Reader view — dedicated document-style reading surface for the generated
// draft. Read-only; no Save, no Edit, no second model.
// =========================================================================

function renderReaderView(host) {
  const container = getComposerContainer();
  if (!container) return;
  container.innerHTML = '';

  var period = state.generatedPeriod || { startDate: '', endDate: '' };
  var periodNorm = normalizePeriod(period.startDate, period.endDate);
  var periodText = periodNorm.status === 'complete'
    ? periodNorm.startDate + ' to ' + periodNorm.endDate + ' (inclusive)'
    : '—';

  // Build navigator links from actual rendered sections (in report order)
  var orderedSectionIds = normalizeReportOrder(state.config.sectionOrder || REPORT_SECTION_ORDER);
  var navigatorLinks = [];

  // Check which sections will be rendered and have content
  orderedSectionIds.forEach(function (id) {
    var isEnabled = false;
    if (id === 'summary' || id === 'closing') {
      isEnabled = Boolean(state.config.narrative && state.config.narrative[id] && state.config.narrative[id].enabled);
    } else {
      isEnabled = Boolean(state.config.sections && state.config.sections[id] && state.config.sections[id].enabled);
    }
    if (!isEnabled) return;

    var label = id.charAt(0).toUpperCase() + id.slice(1);
    if (id === 'summary') label = 'Summary & Highlights';
    else if (id === 'closing') label = 'Closing & Next Steps';
    navigatorLinks.push({ id: 'reportReaderSection-' + id, label: label });
  });
  // Sources is always rendered if there are any sources
  // We'll add it after rendering if sources exist
  // navigatorLinks.push({ id: 'reportReaderSection-sources', label: 'Sources' });

  var navigatorHtml = buildExpandedViewNavigator(navigatorLinks);

  // --- Build the layout ---
  var stickyHeaderHtml = '<div class="reportReaderHeader">' +
    '<button type="button" class="reportReaderBackButton" data-report-action="reader-back-to-composer">Back to Composer</button>' +
    '<div class="reportReaderStatus">' + ((state.workflow && state.workflow.source === 'open') ? 'Saved report' : 'Unsaved draft') + '</div>' +
    '<button type="button" class="reportReaderSaveButton" data-report-action="reader-save-report">Save</button>' +
    '<div class="reportReaderZoom" aria-label="Report Zoom">' +
    '  <button type="button" class="reportReaderZoomBtn" data-action="reader-zoom-decrease" aria-label="Zoom out">−</button>' +
    '  <span class="reportReaderZoomVal" aria-live="polite">' + getReaderFontSizePercent() + '%</span>' +
    '  <button type="button" class="reportReaderZoomBtn" data-action="reader-zoom-increase" aria-label="Zoom in">+</button>' +
    '  <button type="button" class="reportReaderZoomBtn" data-action="reader-zoom-reset" aria-label="Reset zoom">Reset</button>' +
    '</div>' +
    '</div>';

  var gridHtml = '<div class="reportReaderGrid">' +
    '<nav class="reportReaderNavigator"></nav>' +
    '<div class="reportReaderContentCol"></div>' +
    '</div>';

  var layoutHtml = '<div class="reportReaderLayout">' +
    stickyHeaderHtml +
    gridHtml +
    '</div>';

  container.innerHTML = layoutHtml;

  // Re-attach event listeners
  var view = container.querySelector('.reportReaderLayout');
  var header = view.querySelector('.reportReaderHeader');

  function applyReaderZoom() {
    applyReportContentZoom(view, '.reportReaderContentCol', '.reportReaderZoomVal', getReaderFontSize());
  }

  var backBtn = header.querySelector('.reportReaderBackButton');
  if (backBtn) backBtn.addEventListener('click', function () { returnToComposer(); });
  var saveBtn = header.querySelector('.reportReaderSaveButton');
  if (saveBtn) saveBtn.addEventListener('click', function () { saveReport(); });
  var zoomDecBtn = header.querySelector('[data-action="reader-zoom-decrease"]');
  if (zoomDecBtn) zoomDecBtn.addEventListener('click', function () {
    adjustReaderFontSize(-1);
    applyReaderZoom();
  });
  var zoomIncBtn = header.querySelector('[data-action="reader-zoom-increase"]');
  if (zoomIncBtn) zoomIncBtn.addEventListener('click', function () {
    adjustReaderFontSize(1);
    applyReaderZoom();
  });
  var zoomResetBtn = header.querySelector('[data-action="reader-zoom-reset"]');
  if (zoomResetBtn) zoomResetBtn.addEventListener('click', function () {
    setReaderFontSize(READER_FONT_SIZE_DEFAULT_IDX);
    applyReaderZoom();
  });

  // Populate navigator
  var navigatorEl = view.querySelector('.reportReaderNavigator');
  navigatorEl.outerHTML = navigatorHtml;
  navigatorEl = view.querySelector('.wsIndexNavigator');

  // Get content column
  var contentColEl = view.querySelector('.reportReaderContentCol');

  // Document header (title + period) at the top of the content column
  var docHeader = document.createElement('div');
  docHeader.className = 'reportReaderDocHeader';

  var docTitle = document.createElement('h1');
  docTitle.className = 'reportReaderDocTitle';
  docTitle.textContent = 'Report';
  docHeader.appendChild(docTitle);

  var docPeriod = document.createElement('p');
  docPeriod.className = 'reportReaderDocPeriod';
  docPeriod.textContent = 'Period: ' + periodText;
  docHeader.appendChild(docPeriod);

  contentColEl.appendChild(docHeader);

  // Render markdown content
  var markdown = state.generatedMarkdown || '';
  var contentDiv = document.createElement('div');
  contentDiv.className = 'reportReaderContent';
  contentDiv.style.wordWrap = 'break-word';

  var bodyMd = stripFrontmatter(markdown);
  var html = '';
  if (typeof marked !== 'undefined' && typeof marked.parse === 'function') {
    html = marked.parse(bodyMd);
  }
  contentDiv.innerHTML = sanitizeHtml(html);

  // Wrap wide tables
  contentDiv.querySelectorAll('table').forEach(function (table) {
    var wrapper = document.createElement('div');
    wrapper.className = 'reportReaderTableWrap';
    table.parentNode.insertBefore(wrapper, table);
    wrapper.appendChild(table);
  });

  // ACT 1: simplify task reasons
  simplifyTaskReasons(contentDiv);
  // ACT 1: wrap sections
  wrapReaderSections(contentDiv);
  // R2: source links, superscript numbers, expanded-view buttons
  r2EnhanceReader(contentDiv);

  // Enhance Notes section: replace list with structured table (Note | Filename | Date)
  var notesSection = contentDiv.querySelector('.reportReaderSection-notes');
  if (notesSection) {
    var notesList = notesSection.querySelector('ul');
    if (notesList && state.generatedDictionary && state.generatedDictionary.notes) {
      var noteData = state.generatedDictionary.notes;
      // Build table from structured data
      var table = document.createElement('table');
      table.className = 'reportReaderNotesTable';
      var thead = document.createElement('thead');
      var headerRow = document.createElement('tr');
      ['Note', 'Filename', 'Date'].forEach(function (col) {
        var th = document.createElement('th');
        th.textContent = col;
        headerRow.appendChild(th);
      });
      thead.appendChild(headerRow);
      table.appendChild(thead);
      var tbody = document.createElement('tbody');
      noteData.forEach(function (n) {
        var row = document.createElement('tr');
        var noteTitle = n.title || '';
        var notePath = n.path || '';
        var lastSlash = notePath.lastIndexOf('/');
        var noteFilename = lastSlash >= 0 ? notePath.slice(lastSlash + 1) : notePath;
        var displayTitle = noteTitle || noteFilename;
        var date = n.documentDate || '';
        [displayTitle, noteFilename, date].forEach(function (val) {
          var td = document.createElement('td');
          td.textContent = val || '—';
          row.appendChild(td);
        });
        tbody.appendChild(row);
      });
      table.appendChild(tbody);
      // Wrap table for horizontal scrolling on narrow screens
      var tableWrapper = document.createElement('div');
      tableWrapper.className = 'reportReaderNotesTableWrap';
      tableWrapper.appendChild(table);
      // Replace the list with the wrapped table
      notesList.parentNode.replaceChild(tableWrapper, notesList);
    }
  }

  // Mark first h2 as Summary surface
  var firstH2 = contentDiv.querySelector('h2');
  if (firstH2 && firstH2.textContent.trim() === 'Summary') {
    firstH2.classList.add('reportReaderSummary');
  }

  // Remove duplicate title/period from body
  var firstChild = contentDiv.firstElementChild;
  if (firstChild && firstChild.tagName === 'H1' && firstChild.textContent.trim() === 'Report') {
    firstChild.remove();
    var node = contentDiv.firstElementChild;
    var periodP = null;
    while (node) {
      if (node.tagName === 'P' && node.textContent.indexOf('Period:') === 0) {
        periodP = node;
        break;
      }
      if (node.tagName === 'H1' || node.tagName === 'H2') {
        break;
      }
      node = node.nextElementSibling;
    }
    if (periodP) {
      periodP.remove();
    }
  }

  // ACT 2: Sources in own container
  var sourcesHeading = null;
  var contentChildren = contentDiv.children;
  for (var i = 0; i < contentChildren.length; i++) {
    var child = contentChildren[i];
    if (child.tagName === 'H2' && child.textContent.trim() === 'Sources') {
      sourcesHeading = child;
      break;
    }
  }
  if (sourcesHeading) {
    var sourcesWrapper = document.createElement('div');
    sourcesWrapper.className = 'reportReaderSources';
    var sibling = sourcesHeading.nextSibling;
    sourcesWrapper.appendChild(sourcesHeading);
    while (sibling) {
      var next = sibling.nextSibling;
      sourcesWrapper.appendChild(sibling);
      sibling = next;
    }
    contentDiv.appendChild(sourcesWrapper);
  }

  // Enhance Sources section: replace list with structured table (Type | Title | File or path)
  var sourcesSection = contentDiv.querySelector('.reportReaderSources');
  var hasSources = false;
  if (sourcesSection) {
    var sourcesList = sourcesSection.querySelector('ul');
    if (sourcesList && state.generatedDictionary) {
      var dict = state.generatedDictionary;
      var sources = [];
      // Collect sources from structured data
      if (dict.projects && dict.projects.items) {
        dict.projects.items.forEach(function (p) {
          if (p.sourcePath) sources.push({ kind: 'Project', name: p.name, path: p.sourcePath });
        });
      }
      if (dict.tasks && dict.tasks.open) {
        dict.tasks.open.forEach(function (t) {
          if (t.sourcePath) sources.push({ kind: 'Task', name: t.text, path: t.sourcePath });
        });
      }
      if (dict.notes) {
        dict.notes.forEach(function (n) {
          if (n.path) sources.push({ kind: 'Note', name: n.title || n.path, path: n.path });
        });
      }
      if (sources.length > 0) {
        hasSources = true;
        // Build table from structured data
        var table = document.createElement('table');
        table.className = 'reportReaderSourcesTable';
        var thead = document.createElement('thead');
        var headerRow = document.createElement('tr');
        ['Type', 'Title', 'File or path'].forEach(function (col) {
          var th = document.createElement('th');
          th.textContent = col;
          headerRow.appendChild(th);
        });
        thead.appendChild(headerRow);
        table.appendChild(thead);
        var tbody = document.createElement('tbody');
        sources.forEach(function (s) {
          var row = document.createElement('tr');
          [s.kind, s.name, s.path].forEach(function (val) {
            var td = document.createElement('td');
            td.textContent = val || '—';
            row.appendChild(td);
          });
          tbody.appendChild(row);
        });
        table.appendChild(tbody);
        // Wrap table for horizontal scrolling on narrow screens
        var tableWrapper = document.createElement('div');
        tableWrapper.className = 'reportReaderSourcesTableWrap';
        tableWrapper.appendChild(table);
        // Replace the list with the wrapped table
        sourcesList.parentNode.replaceChild(tableWrapper, sourcesList);
      }
    }
  }

  // Add Sources to navigator if sources exist
  if (hasSources) {
    var sourcesLink = { id: 'reportReaderSection-sources', label: 'Sources' };
    var navigatorEl = view.querySelector('.wsIndexNavigator');
    if (navigatorEl) {
      var linkHtml = '<a href="#' + sourcesLink.id + '" class="wsIndexNavLink">' + sourcesLink.label + '</a>';
      navigatorEl.insertAdjacentHTML('beforeend', linkHtml);
    }
  }

  // Add IDs to section headings for navigation
  contentDiv.querySelectorAll('h2').forEach(function (h2, idx) {
    var text = h2.textContent.trim();
    var id = null;
    if (text === 'Summary & Highlights' || text === 'Summary') id = 'reportReaderSection-summary';
    else if (text === 'Projects') id = 'reportReaderSection-projects';
    else if (text === 'Tasks') id = 'reportReaderSection-tasks';
    else if (text === 'Notes') id = 'reportReaderSection-notes';
    else if (text === 'Closing & Next Steps' || text === 'Closing') id = 'reportReaderSection-closing';
    else if (text === 'Sources') id = 'reportReaderSection-sources';
    if (id) h2.id = id;
  });

  // Apply reader font size to layout root (scale owner)
  if (!contentDiv.innerHTML.trim()) {
    contentDiv.textContent = bodyMd;
  }
  // Wrap content in section card for visual parity with Index
  var reportCard = document.createElement('div');
  reportCard.className = 'reportReaderSectionCard';
  reportCard.appendChild(contentDiv);
  contentColEl.appendChild(reportCard);
  applyReaderZoom();

  // Wire navigator clicks to scroll within content column
  navigatorEl.addEventListener('click', function (e) {
    var link = e.target.closest('.wsIndexNavLink');
    if (link) {
      e.preventDefault();
      var targetId = link.getAttribute('href');
      if (targetId && targetId.startsWith('#')) {
        var target = contentColEl.querySelector(targetId);
        if (target) {
          target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }
    }
  });
}

function returnToComposer() {
  // Return from Reader to Composer review state; preserve selection, periods,
  // and initial styles. Do not regenerate.
  state = Object.freeze(Object.assign({}, state, {
    workflow: { step: 'review' },
  }));
  renderComposerView(getComposerContainer());
}

// Build versioned report metadata frontmatter from current Composer state.
// Shared contract between Save and Open.
function buildReportFrontmatter(overrideSelection) {
  var cfg = state.config;
  var sel = overrideSelection || state.selection;
  var lines = [];
  lines.push('---');
  lines.push('report_version: 1');
  lines.push('type: report');
  lines.push('period_start: ' + (cfg.period.startDate || ''));
  lines.push('period_end: ' + (cfg.period.endDate || ''));
  lines.push('project_scope: ' + (cfg.includedDomains.projects && cfg.includedDomains.tasks && cfg.includedDomains.notes ? 'all' : 'partial'));
  lines.push('domains_projects: ' + Boolean(cfg.includedDomains.projects));
  lines.push('domains_tasks: ' + Boolean(cfg.includedDomains.tasks));
  lines.push('domains_notes: ' + Boolean(cfg.includedDomains.notes));
  lines.push('sections_projects_enabled: ' + Boolean(cfg.sections.projects.enabled));
  lines.push('sections_projects_initialView: ' + (cfg.sections.projects.initialView || ''));
  lines.push('sections_projects_periodOverride_start: ' + (cfg.sections.projects.periodOverride && cfg.sections.projects.periodOverride.startDate ? cfg.sections.projects.periodOverride.startDate : ''));
  lines.push('sections_projects_periodOverride_end: ' + (cfg.sections.projects.periodOverride && cfg.sections.projects.periodOverride.endDate ? cfg.sections.projects.periodOverride.endDate : ''));
  lines.push('sections_tasks_enabled: ' + Boolean(cfg.sections.tasks.enabled));
  lines.push('sections_tasks_initialView: ' + (cfg.sections.tasks.initialView || ''));
  lines.push('sections_tasks_periodOverride_start: ' + (cfg.sections.tasks.periodOverride && cfg.sections.tasks.periodOverride.startDate ? cfg.sections.tasks.periodOverride.startDate : ''));
  lines.push('sections_tasks_periodOverride_end: ' + (cfg.sections.tasks.periodOverride && cfg.sections.tasks.periodOverride.endDate ? cfg.sections.tasks.periodOverride.endDate : ''));
  lines.push('sections_notes_enabled: ' + Boolean(cfg.sections.notes.enabled));
  lines.push('sections_notes_initialView: ' + (cfg.sections.notes.initialView || ''));
  lines.push('sections_notes_periodOverride_start: ' + (cfg.sections.notes.periodOverride && cfg.sections.notes.periodOverride.startDate ? cfg.sections.notes.periodOverride.startDate : ''));
  lines.push('sections_notes_periodOverride_end: ' + (cfg.sections.notes.periodOverride && cfg.sections.notes.periodOverride.endDate ? cfg.sections.notes.periodOverride.endDate : ''));
  ['projects', 'tasks', 'notes'].forEach(function (d) {
    lines.push('sections_' + d + '_groupBy: ' + (cfg.sections[d].groupBy || ''));
    lines.push('sections_' + d + '_sortBy: ' + (cfg.sections[d].sortBy || ''));
  });
  lines.push('included_projects: ' + (sel.projectIds ? sel.projectIds.join(',') : ''));
  lines.push('included_tasks: ' + (sel.taskIds ? sel.taskIds.join(',') : ''));
  lines.push('included_notes: ' + (sel.notePaths ? sel.notePaths.join(',') : ''));
  lines.push('section_order: ' + (cfg.sectionOrder ? cfg.sectionOrder.join(',') : ''));
  lines.push('summary_enabled: ' + Boolean(cfg.narrative.summary.enabled));
  if (cfg.narrative.summary.enabled) {
    lines.push('summary_text_json: ' + JSON.stringify(cfg.narrative.summary.text));
  }
  lines.push('closing_enabled: ' + Boolean(cfg.narrative.closing.enabled));
  if (cfg.narrative.closing.enabled) {
    lines.push('closing_text_json: ' + JSON.stringify(cfg.narrative.closing.text));
  }
  lines.push('---');
  lines.push('');
  return lines.join('\n');
}

// Trigger a browser download of the report markdown with frontmatter metadata.
function downloadReport(text, filename) {
  var blob = new Blob([text], { type: 'text/markdown;charset=utf-8' });
  var url = URL.createObjectURL(blob);
  var a = document.createElement('a');
  a.href = url;
  a.download = filename || 'report.md';
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  logComposer('Report downloaded: ' + (filename || 'report.md'));
}

function saveReport() {
  var markdown = state.generatedMarkdown || '';
  if (!markdown) {
    logComposer('No markdown to save');
    return;
  }

  // Build frontmatter from current Composer state
  var frontmatter = buildReportFrontmatter(lastGenerateSelection || undefined);

  // Strip any existing frontmatter from markdown to avoid duplicate blocks.
  // gen.buildMarkdown() may already include a frontmatter block; we replace it
  // with the single canonical block from buildReportFrontmatter().
  var bodyContent = markdown;
  var mdLines = markdown.split('\n');
  var fmStart = -1;
  var fmEnd = -1;
  for (var i = 0; i < mdLines.length; i++) {
    if (mdLines[i].trim() === '---') {
      if (fmStart === -1) {
        fmStart = i;
      } else {
        fmEnd = i;
        break;
      }
    }
  }
  if (fmStart !== -1 && fmEnd !== -1) {
    bodyContent = mdLines.slice(fmEnd + 1).join('\n').replace(/^\n*/, '');
  }

  var fullContent = frontmatter + bodyContent;

  // Trigger download via Blob
  var filename = 'report-' + (state.config.period.startDate || 'unknown') + '-' + (state.config.period.endDate || 'unknown') + '.md';
  downloadReport(fullContent, filename);

  // Mark as saved in composer state
  state = Object.freeze(Object.assign({}, state, {
    workflow: { step: 'saved' },
    savedMarkdown: fullContent,
  }));

  // Notify success
  logComposer('Report saved successfully with metadata frontmatter');
  renderReaderView(getComposerContainer());
}

function openReport() {
  var markdown = state.generatedMarkdown || '';
  if (!markdown) {
    logComposer('No markdown to open');
    return;
  }

  // Parse the frontmatter to recognize a saved report
  var frontmatter = '';
  var lines = markdown.split('\n');
  var i = 0;

  // Look for the --- delimiters that mark the frontmatter
  var frontmatterStart = -1;
  var frontmatterEnd = -1;

  for (i = 0; i < lines.length; i++) {
    if (lines[i].trim() === '---') {
      if (frontmatterStart === -1) {
        frontmatterStart = i;
      } else {
        frontmatterEnd = i;
        break;
      }
    }
  }

  // If we found frontmatter, parse it
  var reportMetadata = {};
  if (frontmatterStart !== -1 && frontmatterEnd !== -1) {
    var frontmatterLines = lines.slice(frontmatterStart + 1, frontmatterEnd);
    for (var j = 0; j < frontmatterLines.length; j++) {
      var line = frontmatterLines[j].trim();
      var colonIndex = line.indexOf(':');
      if (colonIndex !== -1) {
        var key = line.substring(0, colonIndex).trim().toLowerCase();
        var value = line.substring(colonIndex + 1).trim();
        reportMetadata[key] = value;
      }
    }
  }

  // Check if this is a recognized report format
  if (reportMetadata.type !== 'report') {
    // Not a recognized report format - still allow reading the original Markdown
    logComposer('Recognized as Markdown (not a report format); opening as read-only');
    // Fall through to read-only viewing
  }

  // Restore Composer configuration from the saved report
  restoreReportConfig(reportMetadata);

  // Switch to saved-snapshot mode
  state = Object.freeze(Object.assign({}, state, {
    workflow: { step: 'snapshot' },
  }));

  // Render the Reader showing the original Markdown
  renderReaderView(getComposerContainer());
}

async function openReportFromFile(content) {
  if (!content || typeof content !== 'string') {
    throw new Error('No markdown content to open');
  }

  // Parse the frontmatter to recognize a saved report
  var lines = content.split('\n');
  var i = 0;

  // Look for the --- delimiters that mark the frontmatter
  var frontmatterStart = -1;
  var frontmatterEnd = -1;

  for (i = 0; i < lines.length; i++) {
    if (lines[i].trim() === '---') {
      if (frontmatterStart === -1) {
        frontmatterStart = i;
      } else {
        frontmatterEnd = i;
        break;
      }
    }
  }

  // If we found frontmatter, parse it
  var reportMetadata = {};
  if (frontmatterStart !== -1 && frontmatterEnd !== -1) {
    var frontmatterLines = lines.slice(frontmatterStart + 1, frontmatterEnd);
    for (var j = 0; j < frontmatterLines.length; j++) {
      var line = frontmatterLines[j].trim();
      var colonIndex = line.indexOf(':');
      if (colonIndex !== -1) {
        var key = line.substring(0, colonIndex).trim().toLowerCase();
        var value = line.substring(colonIndex + 1).trim();
        reportMetadata[key] = value;
      }
    }
  }

  // Check if this is a recognized report format
  if (reportMetadata.type !== 'report') {
    logComposer('Recognized as Markdown (not a report format); opening as read-only');
  }

  // Activate the Report Composer view via the Workspace Host before mutating state.
  const host = getComposerHost();
  if (!host || typeof host.switchTo !== 'function') {
    throw new Error('Report view is unavailable.');
  }

  const result = await host.switchTo('report-composer', {
    reason: 'open saved report',
    context: { openSavedReport: true },
  });

  if (!result || !['activated', 'noop'].includes(result.status)) {
    throw new Error(
      result?.status === 'busy'
        ? 'The workspace is switching. Try opening the report again.'
        : 'Could not activate the Report view.'
    );
  }

  // Restore Composer configuration from the saved report
  restoreReportConfig(reportMetadata);

  // Switch to generated mode so renderComposerView shows the Reader.
  state = Object.freeze(Object.assign({}, state, {
    workflow: { step: 'generated', source: 'open' },
  }))

  // Extract body (content after frontmatter, or full content if no frontmatter)
  var bodyContent = content;
  if (frontmatterStart !== -1 && frontmatterEnd !== -1) {
    bodyContent = lines.slice(frontmatterEnd + 1).join('\n');
    bodyContent = bodyContent.replace(/^\n*/, '');
  }

  // Persist the body as generatedMarkdown so renderReaderView can render it.
  state = Object.freeze(Object.assign({}, state, {
    generatedMarkdown: bodyContent,
  }))

  // Render the Reader via the shared render path (sanitization, task-reason
  // simplification, document header — all handled by renderReaderView).
  render(getComposerHost());
}

function restoreReportConfig(meta) {
  if (!meta || typeof meta !== 'object') return;

  // Restore global period
  if (meta.period_start && meta.period_end) {
    // Use saved presetId if present; otherwise show Custom (no inference).
    var presetId = meta.period_presetId || '';
    state = Object.freeze(Object.assign({}, state, {
      config: Object.assign({}, state.config, {
        period: {
          startDate: meta.period_start,
          endDate: meta.period_end,
          inclusive: true,
          presetId: presetId || 'custom'
        }
      })
    }));
  }

  // Restore included domains (individual booleans take priority over scope shorthand)
  if (meta.domains_projects !== undefined) {
    state.config.includedDomains.projects = meta.domains_projects === 'true';
  }
  if (meta.domains_tasks !== undefined) {
    state.config.includedDomains.tasks = meta.domains_tasks === 'true';
  }
  if (meta.domains_notes !== undefined) {
    state.config.includedDomains.notes = meta.domains_notes === 'true';
  }
  // Fallback: project_scope shorthand if individual domains not present
  if (meta.domains_projects === undefined && meta.domains_tasks === undefined && meta.domains_notes === undefined) {
    if (meta.project_scope === 'all') {
      state.config.includedDomains.projects = true;
      state.config.includedDomains.tasks = true;
      state.config.includedDomains.notes = true;
    }
  }

  // Restore section overrides and initial styles
  var sections = state.config.sections;
  if (meta.sections_projects_enabled !== undefined) {
    sections.projects.enabled = meta.sections_projects_enabled === 'true';
  }
  var pv = meta['sections_projects_initialview'];
  if (pv !== undefined) sections.projects.initialView = pv;
  if (meta.sections_projects_periodOverride_start !== undefined && meta.sections_projects_periodOverride_start !== '') {
    if (!sections.projects.periodOverride) sections.projects.periodOverride = {};
    sections.projects.periodOverride.startDate = meta.sections_projects_periodOverride_start;
  }
  if (meta.sections_projects_periodOverride_end !== undefined && meta.sections_projects_periodOverride_end !== '') {
    if (!sections.projects.periodOverride) sections.projects.periodOverride = {};
    sections.projects.periodOverride.endDate = meta.sections_projects_periodOverride_end;
  }

  if (meta.sections_tasks_enabled !== undefined) {
    sections.tasks.enabled = meta.sections_tasks_enabled === 'true';
  }
  var pv = meta['sections_tasks_initialview'];
  if (pv !== undefined) sections.tasks.initialView = pv;
  if (meta.sections_tasks_periodOverride_start !== undefined && meta.sections_tasks_periodOverride_start !== '') {
    if (!sections.tasks.periodOverride) sections.tasks.periodOverride = {};
    sections.tasks.periodOverride.startDate = meta.sections_tasks_periodOverride_start;
  }
  if (meta.sections_tasks_periodOverride_end !== undefined && meta.sections_tasks_periodOverride_end !== '') {
    if (!sections.tasks.periodOverride) sections.tasks.periodOverride = {};
    sections.tasks.periodOverride.endDate = meta.sections_tasks_periodOverride_end;
  }

  if (meta.sections_notes_enabled !== undefined) {
    sections.notes.enabled = meta.sections_notes_enabled === 'true';
  }
  var pv = meta['sections_notes_initialview'];
  if (pv !== undefined) sections.notes.initialView = pv;
  // R2: grouping / sorting (old reports without these keys keep defaults).
  ['projects', 'tasks', 'notes'].forEach(function (d) {
    var L = globalThis.MME_REPORT_LAYOUT;
    // The frontmatter parser lowercases keys, so read the lowercase form.
    var raw = { groupBy: meta['sections_' + d + '_groupby'] || sections[d].groupBy, sortBy: meta['sections_' + d + '_sortby'] || sections[d].sortBy };
    var norm = L ? L.normalizeSectionLayout(d, raw) : raw;
    sections[d].groupBy = norm.groupBy;
    sections[d].sortBy = norm.sortBy;
  });
  if (meta.sections_notes_periodOverride_start !== undefined && meta.sections_notes_periodOverride_start !== '') {
    if (!sections.notes.periodOverride) sections.notes.periodOverride = {};
    sections.notes.periodOverride.startDate = meta.sections_notes_periodOverride_start;
  }
  if (meta.sections_notes_periodOverride_end !== undefined && meta.sections_notes_periodOverride_end !== '') {
    if (!sections.notes.periodOverride) sections.notes.periodOverride = {};
    sections.notes.periodOverride.endDate = meta.sections_notes_periodOverride_end;
  }

  // Restore included item IDs by section
  if (meta.included_projects) {
    state.selection.projectIds = meta.included_projects.split(',').filter(Boolean);
  }
  if (meta.included_tasks) {
    state.selection.taskIds = meta.included_tasks.split(',').filter(Boolean);
  }
  if (meta.included_notes) {
    state.selection.notePaths = meta.included_notes.split(',').filter(Boolean);
  }

  // Restore section order (normalize; fall back to canonical order for old files)
  if (meta.section_order) {
    var parsedOrder = meta.section_order.split(',').filter(Boolean);
    var normalizedOrder = normalizeReportOrder(parsedOrder);
    state = Object.freeze(Object.assign({}, state, {
      config: Object.assign({}, state.config, {
        sectionOrder: normalizedOrder
      })
    }));
  }

  // Restore narrative blocks (summary / closing).
  // Validate flag, validate JSON.parse returns a string, never leak hidden text.
  if (meta.summary_enabled !== undefined) {
    state.config.narrative.summary.enabled = meta.summary_enabled === 'true';
  }
  if (meta.summary_text_json !== undefined && state.config.narrative.summary.enabled) {
    try {
      var parsed = JSON.parse(meta.summary_text_json);
      if (typeof parsed === 'string') {
        state.config.narrative.summary.text = parsed;
      }
    } catch {}
  }
  if (meta.closing_enabled !== undefined) {
    state.config.narrative.closing.enabled = meta.closing_enabled === 'true';
  }
  if (meta.closing_text_json !== undefined && state.config.narrative.closing.enabled) {
    try {
      var parsed = JSON.parse(meta.closing_text_json);
      if (typeof parsed === 'string') {
        state.config.narrative.closing.text = parsed;
      }
    } catch {}
  }
}

function recomputeProjection() {
  renderComposerView();
  return getState();
}

// =========================================================================
// Wire actions immediately (DOM may already be ready when module loads)
// =========================================================================



// =========================================================================
// Workspace Host integration — dedicated Composer route
// Reuses MME_WORKSPACE_HOST (same owner as Projects and Workspace Index)
// =========================================================================

// =========================================================================
// R2 helpers — section layout tools, reader links, expanded views
// =========================================================================

function r2TaskPriority(task) {
  try {
    var LC = globalThis.MME_TASK_LIFECYCLE;
    if (LC && typeof LC.normalizeTask === 'function') {
      var n = LC.normalizeTask(task);
      if (n && n.priority) return n.priority;
    }
  } catch (e) { /* fall through */ }
  return task && task.priority ? task.priority : null;
}

async function r2OpenExpanded(domain) {
  try {
    // Set return target so "← Back to Report" works from Projects/Task Board.
    var NH = globalThis.MME_NAVIGATION;
    if (NH && typeof NH.setReturnTarget === 'function') {
      NH.setReturnTarget({ mode: 'report-composer', label: 'Report' });
    }
    var TB = globalThis.MME_TOPBAR;
    if (TB && typeof TB.refresh === 'function') TB.refresh();
    if (domain === 'projects') {
      var H = getComposerHost();
      if (H && typeof H.switchTo === 'function') { await H.switchTo('projects', { reason: 'report expanded projects' }); return; }
      var pb = document.getElementById('workspaceProjectsOpenButton');
      if (pb) pb.click();
    } else if (domain === 'tasks') {
      var tb = document.getElementById('workspaceTaskBoardBtn');
      if (tb) tb.click();
    }
  } catch (e) { logComposer('R2 expanded view failed: ' + (e && e.message ? e.message : e)); }
}

function r2ExpandButton(domain) {
  var b = document.createElement('button');
  b.type = 'button';
  b.className = 'r2ExpandBtn';
  b.dataset.r2Expand = domain;
  b.textContent = '⤢';
  var label = domain === 'projects' ? 'Open Projects view' : 'Open Task Board';
  b.title = label;
  b.setAttribute('aria-label', label);
  b.addEventListener('click', function (ev) { ev.preventDefault(); ev.stopPropagation(); r2OpenExpanded(domain); });
  return b;
}

function r2AppendSectionTools(cardTitle, domain, host) {
  var L = globalThis.MME_REPORT_LAYOUT;
  if (!L || !L.OPTIONS[domain]) return;
  var cfg = state.config.sections[domain];
  var norm = L.normalizeSectionLayout(domain, cfg);
  cfg.groupBy = norm.groupBy;
  cfg.sortBy = norm.sortBy;
  var wrap = document.createElement('span');
  wrap.className = 'r2SectionTools';
  [['groupBy', 'Group'], ['sortBy', 'Sort']].forEach(function (pair) {
    var key = pair[0];
    var lab = document.createElement('label');
    lab.className = 'r2ToolLabel';
    var t = document.createElement('span');
    t.textContent = pair[1];
    var sel = document.createElement('select');
    sel.className = 'r2ToolSelect';
    sel.dataset.r2Domain = domain;
    sel.dataset.r2Key = key;
    L.OPTIONS[domain][key].forEach(function (v) {
      var o = document.createElement('option');
      o.value = v;
      o.textContent = L.LABELS[v] || v;
      if (v === cfg[key]) o.selected = true;
      sel.appendChild(o);
    });
    sel.addEventListener('change', function () {
      state.config.sections[domain][key] = sel.value;
      logComposer('R2 ' + domain + ' ' + key + ' = ' + sel.value);
      renderComposerView(host);
    });
    lab.appendChild(t);
    lab.appendChild(sel);
    wrap.appendChild(lab);
  });
  if (domain === 'projects' || domain === 'tasks') wrap.appendChild(r2ExpandButton(domain));
  cardTitle.appendChild(wrap);
}

function r2EnhanceReader(contentDiv) {
  if (!contentDiv) return;
  var L = globalThis.MME_REPORT_LAYOUT;
  contentDiv.classList.add('r2Reader');
  // Expanded-view buttons beside the Projects / Tasks titles (screen only).
  ['projects', 'tasks'].forEach(function (d) {
    var h = contentDiv.querySelector('.reportReaderSection-' + d + ' > h2');
    if (h && !h.querySelector('.r2ExpandBtn')) h.appendChild(r2ExpandButton(d));
  });
  // Numbered Sources entries get ids so superscripts can jump to them.
  var sourcesH = Array.prototype.find.call(contentDiv.querySelectorAll('h2'), function (h) { return h.textContent.trim() === 'Sources'; });
  var sourceItems = [];
  if (sourcesH) {
    var n = sourcesH.nextElementSibling;
    while (n && n.tagName !== 'OL' && n.tagName !== 'H2') n = n.nextElementSibling;
    if (n && n.tagName === 'OL') {
      sourceItems = Array.prototype.slice.call(n.children);
      n.classList.add('r2Sources');
      sourceItems.forEach(function (li, i) { li.id = 'r2src-' + (i + 1); });
    }
  }
  contentDiv.querySelectorAll('a[href]').forEach(function (a) {
    var h = a.getAttribute('href') || '';
    var m = h.match(/^#src-(\d+)$/);
    if (m) {
      a.classList.add('r2SrcSup');
      a.title = 'Source ' + m[1];
      a.addEventListener('click', function (ev) {
        ev.preventDefault();
        var target = contentDiv.querySelector('#r2src-' + m[1]);
        if (!target) return;
        target.scrollIntoView({ block: 'center', behavior: 'smooth' });
        target.classList.remove('r2Flash');
        void target.offsetWidth;
        target.classList.add('r2Flash');
      });
      return;
    }
    var src = L ? L.parseSourceHref(h) : null;
    if (!src) return;
    a.classList.add('r2SrcLink');
    a.title = 'Open ' + src.path + (src.line ? ' · line ' + src.line : '');
    a.addEventListener('click', function (ev) {
      ev.preventDefault();
      ev.stopPropagation();
      var P = globalThis.MME_REPORT_PEEK;
      if (P && typeof P.open === 'function') {
        P.open({ path: src.path, line: src.line || 1, title: a.textContent.trim() || src.path });
      } else {
        logComposer('R2: peek unavailable for ' + src.path);
      }
    });
  });
}

function getComposerHost() {
  return typeof globalThis.MME_WORKSPACE_HOST === 'object'
    ? globalThis.MME_WORKSPACE_HOST
    : null;
}

let composerContainer = null;

function getComposerContainer() {
  if (!composerContainer) {
    composerContainer = document.createElement('div');
    composerContainer.id = 'workspaceReportComposer';
    composerContainer.className = 'workspaceSection workspaceReportComposer';
    composerContainer.hidden = true;
    composerContainer.setAttribute('aria-label', 'Report Composer');
    // Reuse the working Expanded View layout convention: mount into #layout
    // (positioned below the main toolbar) instead of document.body, so the
    // Composer header is not clipped under the toolbar and the view owns its
    // scroll container. Fall back to document.body only if #layout is absent.
    const layout = document.getElementById('layout');
    if (layout) {
      layout.appendChild(composerContainer);
    } else {
      document.body.appendChild(composerContainer);
    }
  }
  return composerContainer;
}

// Sync the Sidebar's visible date/domain inputs to the Composer session on
// first open, when the Composer has no period set yet. This guarantees the
// dates and domains the user chose in the Sidebar arrive on the Composer's
// first open without requiring a second edit. Never overwrites a live
// Composer configuration. Reads the DOM inputs (not legacy temporaryConfig).
function syncSidebarConfigToComposerIfEmpty() {
  var hasPeriod = Boolean(state.config.period.startDate && state.config.period.endDate);
  if (hasPeriod) return;

  var startInput = document.getElementById('reportStartDate');
  var endInput = document.getElementById('reportEndDate');
  if (startInput && endInput && startInput.value && endInput.value) {
    setPeriod(startInput.value, endInput.value, document.getElementById('reportPeriodPreset')?.value || 'custom');
  }

  ['projects', 'tasks', 'notes'].forEach(function (domain) {
    var cb = document.getElementById('report' + domain.charAt(0).toUpperCase() + domain.slice(1));
    if (cb) {
      setDomain(domain, cb.checked);
    }
  });
}

function composerActivate(context = {}) {
  const openingSavedReport = context.openSavedReport === true;
  if (!openingSavedReport) syncSidebarConfigToComposerIfEmpty();

  const container = getComposerContainer();
  container.hidden = false;
  document.documentElement.classList.add('report-composer-active');

  if (!openingSavedReport) {
    try {
      renderComposerView(container);
    } catch (e) {
      logComposer('Composer render failed: ' + (e?.message || e));
      container.innerHTML =
        '<div style="padding:16px;color:var(--danger,#c62828);font-size:12px;">' +
        'Composer render error: ' + escapeHtml(e?.message || String(e)) +
        '</div>';
    }
  }
  return Object.freeze({ activated: true });
}

function composerDeactivate() {
  const container = getComposerContainer();
  if (container) {
    container.hidden = true;
    document.documentElement.classList.remove('report-composer-active');
  }
  return Object.freeze({ status: 'deactivated' });
}

function composerRefresh() {
  const container = getComposerContainer();
  if (container && !container.hidden) {
    renderComposerView(container);
  }
  return Object.freeze({ status: 'refreshed' });
}

function composerDetach() {
  return Object.freeze({ status: 'detached' });
}

function composerGetState() {
  return Object.freeze({ ...getState(), sharedConfigRevision });
}

function composerRestoreState(savedState) {
  if (!savedState) return;
  if (Number.isInteger(savedState.sharedConfigRevision) &&
      savedState.sharedConfigRevision !== sharedConfigRevision) {
    return;
  }
  // Session state is authoritative. Seed config from a Host restore snapshot
  // only on first entry (no period set yet); never overwrite a live Composer
  // configuration with a stale Host restore snapshot, Quick Report
  // temporaryConfig, or a rerender. Selection and workflow still resume.
  if (savedState.config && (!state.config.period.startDate && !state.config.period.endDate)) {
    state = Object.freeze(Object.assign({}, state, {
      config: Object.assign({}, state.config, savedState.config)
    }));
  } else if (savedState.config && savedState.config.period) {
    // Period already set in session; preserve exact dates and presetId from session.
    // Do not overwrite with savedState.config.period (which may be stale).
    // Only sync other config fields if missing.
    var sessionPeriod = state.config.period;
    var mergedConfig = Object.assign({}, state.config, savedState.config, {
      period: sessionPeriod
    });
    state = Object.freeze(Object.assign({}, state, {
      config: mergedConfig
    }));
  }
  if (savedState.selection) {
    state = Object.freeze(Object.assign({}, state, {
      selection: Object.assign({}, state.selection, savedState.selection)
    }));
  }
  if (savedState.workflow) {
    state = Object.freeze(Object.assign({}, state, {
      workflow: Object.assign({}, state.workflow, savedState.workflow)
    }));
  }
}

let composerRegistered = false;

function registerComposerWithHost() {
  if (composerRegistered) return;
  const host = getComposerHost();
  if (!host) return;
  try {
    host.register(Object.freeze({
      id: 'report-composer',
      title: 'Report Composer',
      activate: composerActivate,
      deactivate: composerDeactivate,
      refresh: composerRefresh,
      detach: composerDetach,
      getState: composerGetState,
      restoreState: composerRestoreState,
    }));
    composerRegistered = true;
  } catch (e) {}
}

if (typeof globalThis !== 'undefined' && typeof globalThis.MME_WORKSPACE_HOST === 'object') {
  registerComposerWithHost();
} else if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
  if (typeof globalThis !== 'undefined' && globalThis.MME_MAIN_READY === true) {
    registerComposerWithHost();
  } else {
    window.addEventListener('mme-main-ready', registerComposerWithHost, { once: true });
  }
}

// =========================================================================
// Publish Composer API via established global pattern
// =========================================================================

const composerAPI = Object.freeze({
  open,
  returnToWorkspace,
  returnToComposer,
  render,
  refresh,
  reset,
  getState,
  setPeriod,
  setDomain,
  setSectionPeriod,
  setSectionOrder,
  moveSectionOrder,
  setSectionsEnabled,
  setSectionNarrative,
  setRecordSelected,
  selectEligible,
  clearSelection,
  buildSelection,
  generateReport,
  openReportFromFile,
  recomputeProjection,
});

if (typeof globalThis !== 'undefined') {
  globalThis.MME_REPORT_COMPOSER = composerAPI;
}
if (typeof window !== 'undefined') {
  window.MME_REPORT_COMPOSER = composerAPI;
}



// =========================================================================
// Configure record table builder
// =========================================================================

function buildSectionRecordTable(domain, records, selectedIds, host) {
  var L = globalThis.MME_REPORT_LAYOUT;
  var tableWrapper = document.createElement('div');
  tableWrapper.className = 'reportComposerTableWrapper';
  var table = document.createElement('table');
  table.className = 'reportComposerRecordTable';
  table.id = 'reportComposer' + domain.charAt(0).toUpperCase() + domain.slice(1) + 'List';

  var cfg = state.config.sections[domain];
  var norm = L ? L.normalizeSectionLayout(domain, cfg) : { groupBy: 'none', sortBy: 'name' };
  var groups = L ? L.arrange(domain, records, norm) : [{ key: '', label: '', rows: records }];

  // Table header
  var thead = document.createElement('thead');
  var headerRow = document.createElement('tr');
  var thInclude = document.createElement('th');
  thInclude.className = 'reportComposerTableThInclude';
  thInclude.style.width = '48px';
  thInclude.textContent = 'Include';
  headerRow.appendChild(thInclude);
  var thTitle = document.createElement('th');
  thTitle.className = 'reportComposerTableThTitle';
  thTitle.textContent = domain.charAt(0).toUpperCase() + domain.slice(1);
  headerRow.appendChild(thTitle);
  if (domain === 'projects') {
    var thStage = document.createElement('th');
    thStage.className = 'reportComposerTableThStage';
    thStage.style.width = '120px';
    thStage.textContent = 'Stage/Status';
    headerRow.appendChild(thStage);
    var thWhy = document.createElement('th');
    thWhy.className = 'reportComposerTableThWhy';
    thWhy.textContent = 'Why';
    headerRow.appendChild(thWhy);
    var thSource = document.createElement('th');
    thSource.className = 'reportComposerTableThSource';
    thSource.style.width = '180px';
    thSource.textContent = 'Source';
    headerRow.appendChild(thSource);
  } else if (domain === 'tasks') {
    var thStatus = document.createElement('th');
    thStatus.className = 'reportComposerTableThStatus';
    thStatus.style.width = '100px';
    thStatus.textContent = 'Status';
    headerRow.appendChild(thStatus);
    var thDate = document.createElement('th');
    thDate.className = 'reportComposerTableThDate';
    thDate.style.width = '120px';
    thDate.textContent = 'Date';
    headerRow.appendChild(thDate);
    var thWhy = document.createElement('th');
    thWhy.className = 'reportComposerTableThWhy';
    thWhy.textContent = 'Why';
    headerRow.appendChild(thWhy);
    var thSource = document.createElement('th');
    thSource.className = 'reportComposerTableThSource';
    thSource.style.width = '180px';
    thSource.textContent = 'Source';
    headerRow.appendChild(thSource);
  } else if (domain === 'notes') {
    var thDate = document.createElement('th');
    thDate.className = 'reportComposerTableThDate';
    thDate.style.width = '120px';
    thDate.textContent = 'Date';
    headerRow.appendChild(thDate);
    var thWhy = document.createElement('th');
    thWhy.className = 'reportComposerTableThWhy';
    thWhy.textContent = 'Why';
    headerRow.appendChild(thWhy);
    var thSource = document.createElement('th');
    thSource.className = 'reportComposerTableThSource';
    thSource.style.width = '180px';
    thSource.textContent = 'Source';
    headerRow.appendChild(thSource);
  }
  thead.appendChild(headerRow);
  table.appendChild(thead);

  // Table body
  var tbody = document.createElement('tbody');
  if (records.length === 0) {
    var emptyRow = document.createElement('tr');
    var emptyCell = document.createElement('td');
    emptyCell.className = 'reportComposerTableEmpty';
    var colCount = domain === 'projects' ? 5 : domain === 'tasks' ? 5 : 4;
    emptyCell.colSpan = colCount;
    emptyCell.textContent = 'No ' + domain.charAt(0).toUpperCase() + domain.slice(1).toLowerCase() + ' match this period.';
    emptyRow.appendChild(emptyCell);
    tbody.appendChild(emptyRow);
  } else {
    var totalCols = domain === 'projects' ? 6 : domain === 'tasks' ? 6 : 5;
    groups.forEach(function(group) {
      if (group.key && norm.groupBy !== 'none') {
        var groupRow = document.createElement('tr');
        groupRow.className = 'r2GroupRow';
        var groupCell = document.createElement('td');
        groupCell.colSpan = totalCols;
        groupCell.textContent = group.label + ' (' + group.rows.length + ')';
        groupRow.appendChild(groupCell);
        tbody.appendChild(groupRow);
      }
      group.rows.forEach(function(record) {
        var row = document.createElement('tr');
        row.className = 'reportComposerRecordRow';
        var recordId = domain === 'projects' ? record.id :
                       domain === 'tasks' ? record.id :
                       record.path;
        var isChecked = selectedIds.includes(recordId);

        // Include checkbox cell
        var tdInclude = document.createElement('td');
        tdInclude.className = 'reportComposerTableTdInclude';
        var checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.className = 'reportComposerRecordCheckbox';
        checkbox.id = 'reportComposerRecordCb-' + recordId;
        checkbox.value = recordId;
        checkbox.checked = isChecked;
        checkbox.addEventListener('change', function () {
          if (checkbox.checked) {
            if (!selectedIds.includes(recordId)) selectedIds.push(recordId);
          } else {
            var idx = selectedIds.indexOf(recordId);
            if (idx >= 0) selectedIds.splice(idx, 1);
          }
          renderComposerView(host);
        });
        tdInclude.appendChild(checkbox);
        row.appendChild(tdInclude);

        // Title cell — name is a peek button (does NOT toggle inclusion)
        var tdTitle = document.createElement('td');
        tdTitle.className = 'reportComposerTableTdTitle';
        var titleBtn = document.createElement('button');
        titleBtn.type = 'button';
        titleBtn.className = 'r2PeekName';
        titleBtn.textContent = domain === 'projects' ? record.name :
                        domain === 'tasks' ? record.text :
                        (record.title || (record.sourcePath ? record.sourcePath.split('/').pop() : '')) || '—';
        titleBtn.title = titleBtn.textContent;
        titleBtn.addEventListener('click', function (ev) {
          ev.preventDefault();
          ev.stopPropagation();
          var P = globalThis.MME_REPORT_PEEK;
          if (P && typeof P.open === 'function') {
            P.open({ path: record.sourcePath || '', line: Number(record.sourceLine || 0) || 1, title: titleBtn.textContent });
          } else {
            logComposer('R2: peek unavailable for ' + (record.sourcePath || ''));
          }
        });
        tdTitle.appendChild(titleBtn);
        if (domain === 'tasks') { // C1b composer crumb
          var crumbText = record.context && record.context.breadcrumb;
          if (crumbText) {
            var crumbEl = document.createElement('div');
            crumbEl.className = 'mmeCrumb';
            crumbEl.textContent = crumbText;
            crumbEl.title = crumbText;
            tdTitle.appendChild(crumbEl);
          }
        }
        row.appendChild(tdTitle);

        // Domain-specific cells
        if (domain === 'projects') {
          var tdStage = document.createElement('td');
          tdStage.className = 'reportComposerTableTdStage';
          var stageParts = [];
          if (record.stage) stageParts.push(capitalize(record.stage));
          if (record.state) stageParts.push(capitalize(record.state));
          tdStage.textContent = stageParts.join(' / ') || '—';
          row.appendChild(tdStage);

          var tdWhy = document.createElement('td');
          tdWhy.className = 'reportComposerTableTdWhy';
          tdWhy.textContent = L ? L.whyWord('projects', record) : '—';
          row.appendChild(tdWhy);

          var tdSource = document.createElement('td');
          tdSource.className = 'reportComposerTableTdSource';
          tdSource.textContent = record.sourcePath || '—';
          row.appendChild(tdSource);
        } else if (domain === 'tasks') {
          var tdStatus = document.createElement('td');
          tdStatus.className = 'reportComposerTableTdStatus';
          tdStatus.textContent = capitalize(record.status) || '—';
          row.appendChild(tdStatus);

          var tdDate = document.createElement('td');
          tdDate.className = 'reportComposerTableTdDate';
          var tdInfo = L ? taskDateInfo(L, record) : { date: '', source: '' };
          var dateCell = tdInfo.date || '—';
          if (tdInfo.source === 'note') {
            tdDate.style.opacity = '0.6';
            tdDate.style.fontStyle = 'italic';
          }
          tdDate.textContent = dateCell;
          row.appendChild(tdDate);

          var tdWhy = document.createElement('td');
          tdWhy.className = 'reportComposerTableTdWhy';
          tdWhy.textContent = L ? L.whyWord('tasks', record) : '—';
          row.appendChild(tdWhy);

          var tdSource = document.createElement('td');
          tdSource.className = 'reportComposerTableTdSource';
          tdSource.textContent = record.sourcePath || '—';
          row.appendChild(tdSource);
        } else if (domain === 'notes') {
          var tdDate = document.createElement('td');
          tdDate.className = 'reportComposerTableTdDate';
          tdDate.textContent = record.documentDate || '—';
          row.appendChild(tdDate);

          var tdWhy = document.createElement('td');
          tdWhy.className = 'reportComposerTableTdWhy';
          tdWhy.textContent = L ? L.whyWord('notes', record) : '—';
          row.appendChild(tdWhy);

          var tdSource = document.createElement('td');
          tdSource.className = 'reportComposerTableTdSource';
          var sourcePath = record.sourcePath || '';
          var filename = sourcePath ? sourcePath.split('/').pop() : '';
          tdSource.textContent = filename || '—';
          if (sourcePath) {
            tdSource.title = sourcePath;
          }
          row.appendChild(tdSource);
        }

        tbody.appendChild(row);
      });
    });
  }
  table.appendChild(tbody);

  var tableWrapper = document.createElement('div');
  tableWrapper.className = 'reportComposerTableWrapper';
  tableWrapper.appendChild(table);
  return tableWrapper;
}

function capitalize(s) { s = String(s || ''); return s ? s.charAt(0).toUpperCase() + s.slice(1) : ''; }

function taskDateInfo(L, record) {
  var d = record.relevantDates || {};
  if (d.completedDate) return { date: d.completedDate, source: 'done' };
  if (d.dueDate) return { date: d.dueDate, source: 'due' };
  var nd = record.sourceNoteDate || '';
  if (nd) return { date: nd, source: 'note' };
  return { date: '', source: 'note' };
}
})()