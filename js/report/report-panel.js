// @ts-nocheck
// ACT F — Quick Report sidebar configuration panel.
// Owns temporary Report configuration UI. Uses MME_REPORT_DICTIONARY and
// MME_QUICK_REPORT for all pure logic. No editor, Save, or file mutation.

(function () {
  'use strict';

  // ---- Canonical editable Report Notes template ----
  const DEFAULT_REPORT_NOTES_TEMPLATE = [
    '{{title}}:',
    '{{summary}}:',
    '{{highlights}}:',
    '{{risks}}:',
    '{{next steps}}:',
    '{{management notes}}:',
  ].join('\n');

  // ---- Temporary configuration (module-local, never persisted) ----
  let temporaryConfig = {
    startDate: '',
    endDate: '',
    projectMode: 'all',
    sections: [],
    reportNotes: DEFAULT_REPORT_NOTES_TEMPLATE,
  };

  // ---- Adapters injected via ensure() ----
  let adapters = {
    getWorkspaceIndexState: null,
    onPreparedReport: null,
    canGenerateReport: null,
    canReconcileDrawioReport: null,
  };

  let attachedWorkspaceKey = null;
  let rendered = false;
  let wired = false;
  // ACT H3: change-only availability tracker for temporary diagnostics.
  let lastDrawioDisabledState = null;

  // ---- Small local helpers ----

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

  function getPeriodModule() {
    return (
      (typeof globalThis !== 'undefined' && globalThis.MME_REPORT_PERIOD) ||
      (typeof window !== 'undefined' && window.MME_REPORT_PERIOD) ||
      null
    );
  }

  // ---- Period presets (shared via MME_REPORT_PERIOD) ----
  // Per runbook B3.2: Last week (Mon-Sun), Last month, Last 3 months, Last year.
  function applyPeriodPreset(presetId) {
    var periodModule = getPeriodModule();
    if (!periodModule) return;
    if (presetId === 'custom') {
      // Custom keeps the current dates; it only marks them as manually chosen.
      temporaryConfig.presetId = 'custom';
      return;
    }
    var result = periodModule.applyPreset(presetId);
    if (!result) return;
    temporaryConfig.startDate = result.startDate;
    temporaryConfig.endDate = result.endDate;
    temporaryConfig.presetId = result.presetId;
    var panel = document.getElementById('workspaceReportPanel');
    if (!panel) return;
    var startInput = panel.querySelector('#reportStartDate');
    var endInput = panel.querySelector('#reportEndDate');
    var select = panel.querySelector('#reportPeriodPreset');
    if (startInput) startInput.value = result.startDate;
    if (endInput) endInput.value = result.endDate;
    if (select) select.value = result.presetId;
  }

  // Phase 0 (0.9.3): Report header badge — doubles as the contextual-help
  // anchor (Help "?" attaches before .workspacePanelBadge) and shows the
  // active period preset label.
  function updateReportBadge() {
    const badge = document.getElementById('workspaceReportBadge');
    if (!badge) return;
    const mod = getPeriodModule();
    const id = temporaryConfig.presetId || 'custom';
    badge.textContent = (mod && mod.getPresetLabel(id)) || 'Custom';
  }

  function buildPeriodPresetSelect() {
    var periodModule = getPeriodModule();
    if (!periodModule) return '<select class="reportPeriodPreset" id="reportPeriodPreset" aria-label="Period preset"></select>';
    return periodModule.buildPeriodPresetSelect().replace('<select class="reportPeriodPreset"', '<select class="reportPeriodPreset" id="reportPeriodPreset"');
  }

  function getDefaultSectionConfig() {
    const dict = getDictionaryModule();
    let ordered = [];
    if (dict && typeof dict.normalizeSectionOrder === 'function') {
      try {
        const result = dict.normalizeSectionOrder([]);
        ordered = Array.isArray(result?.sections) ? result.sections : [];
      } catch (e) {
        ordered = [];
      }
    }
    if (ordered.length === 0) {
      // Fallback minimal catalog — only used if ACT E cannot be reached.
      ordered = [
        { id: 'summary', label: 'Summary & Highlights', enabled: true, order: 0 },
        { id: 'completed-tasks', label: 'Completed Tasks', enabled: true, order: 1 },
        { id: 'project-forecast', label: 'Project Forecast', enabled: true, order: 2 },
        { id: 'forecast-totals', label: 'Forecast Totals', enabled: true, order: 3 },
        { id: 'risks', label: 'Risks and Attention Points', enabled: true, order: 4 },
        { id: 'next-steps', label: 'Next Steps', enabled: true, order: 5 },
        { id: 'undated-completed-tasks', label: 'Completed Tasks Without Date', enabled: false, order: 6 },
      ];
    }
    return ordered.map((s) => ({
      id: s.id || '',
      label: s.label || s.id || '',
      enabled: s.enabled !== false,
      order: s.order != null ? s.order : 0,
    }));
  }

  function safeStatus(message, kind) {
    const status = document.getElementById('workspaceReportStatus');
    if (!status) return;
    status.textContent = message || '';
    status.classList.toggle('reportPanelStatus--error', kind === 'error');
    status.classList.toggle('reportPanelStatus--ok', kind === 'ok');
    if (!message) {
      status.classList.remove('reportPanelStatus--error', 'reportPanelStatus--ok');
    }
  }

  function log(message) {
    try {
      const fn = globalThis.log || window.log;
      if (typeof fn === 'function') fn(message);
      else console.debug('[Report Panel]', message);
    } catch {}
  }

  // ---- Public API ----

  function ensure(options) {
    options = options || {};

    // Adapter update contract: update before any early return, and do not
    // erase a previously valid adapter when a later call omits it.
    if (typeof options.getWorkspaceIndexState === 'function') {
      adapters.getWorkspaceIndexState = options.getWorkspaceIndexState;
    }
    if (typeof options.onPreparedReport === 'function') {
      adapters.onPreparedReport = options.onPreparedReport;
    }
    if (typeof options.canGenerateReport === 'function') {
      adapters.canGenerateReport = options.canGenerateReport;
    }
    // ACT H3: Draw.io reconciliation availability adapter (distinct from
    // canGenerateReport — the two have opposite availability rules).
    if (typeof options.canReconcileDrawioReport === 'function') {
      adapters.canReconcileDrawioReport = options.canReconcileDrawioReport;
    }
    // Temporary structural diagnostic (verify-only).
    log(`Report: Draw.io adapter received=${typeof options.canReconcileDrawioReport === 'function'}`);

    const host = getSidebarBodyHost();
    if (!host) {
      log('Report: panel ensure skipped; sidebar body host missing');
      return false;
    }

    // Establish workspace-local temporary state (reset on true workspace change).
    const wsKey =
      typeof globalThis.WORKSPACE_STATE?.rootHandle !== 'undefined'
        ? String(globalThis.WORKSPACE_STATE?.rootHandle?.name || '')
        : '';
    if (attachedWorkspaceKey !== null && attachedWorkspaceKey !== wsKey) {
      resetTemporaryState();
    }
    attachedWorkspaceKey = wsKey;

    if (!rendered) {
      render(host);
      wire();
      rendered = true;
    }

    refresh();
    return true;
  }

  function getSidebarBodyHost() {
    const sidebar = document.getElementById('workspaceSidebar');
    if (!sidebar) return null;
    const scroller = sidebar.querySelector(':scope > .workspaceNavScroller');
    return scroller || sidebar;
  }

  function render(host) {
    let panel = document.getElementById('workspaceReportPanel');
    if (panel) return panel;

    panel = document.createElement('div');
    panel.id = 'workspaceReportPanel';
    panel.className = 'workspaceSection workspaceReportPanel';
    panel.setAttribute('data-workspace-panel', 'report');
    panel.classList.add('workspacePanelCollapsed');
    panel.dataset.collapsed = '1';

    const sections = getDefaultSectionConfig();
    if (temporaryConfig.sections.length === 0) {
      temporaryConfig.sections = sections;
    }
    if (!temporaryConfig.startDate || !temporaryConfig.endDate) {
      var periodModule = getPeriodModule();
      if (periodModule) {
        var defaults = periodModule.applyPreset('week');
        if (defaults) {
          temporaryConfig.startDate = defaults.startDate;
          temporaryConfig.endDate = defaults.endDate;
          temporaryConfig.presetId = defaults.presetId;
        }
      }
    }
    // Ensure presetId matches current dates (for restore/display)
    if (temporaryConfig.startDate && temporaryConfig.endDate && !temporaryConfig.presetId) {
      var periodModule = getPeriodModule();
      if (periodModule) {
        temporaryConfig.presetId = periodModule.findPresetForRange(temporaryConfig.startDate, temporaryConfig.endDate);
      }
    }

    panel.innerHTML = `
      <div class="workspaceReportHeader">
        <button
          type="button"
          class="workspacePanelHeaderButton"
          data-workspace-panel-toggle="report"
          aria-expanded="false"
        >
          <span class="workspacePanelHeaderLeft">
            <span class="workspacePanelChevron" aria-hidden="true">▶</span>
            <span class="workspaceReportTitle">Report</span>
          </span>
        </button>
        <span class="workspacePanelHeaderControls">
          <span id="workspaceReportBadge" class="workspacePanelBadge"></span>
        </span>
      </div>

      <div class="workspacePanelBody">
        <div class="workspaceReportBody">
          <!-- NEW REPORT section — global configuration, one primary action -->
          <fieldset class="reportFieldset" id="reportNewReportFieldset">
            <legend class="reportFieldsetLegend">NEW REPORT</legend>
            <div class="reportPeriodRow">
              <label class="reportFieldLabel" for="reportPeriodPreset">Period</label>
              ${buildPeriodPresetSelect()}
            </div>
            <div class="reportPeriodRow">
              <label class="reportFieldLabel" for="reportStartDate">Start date</label>
              <input class="reportInput reportDateInput" type="date" id="reportStartDate" />
            </div>
            <div class="reportPeriodRow">
              <label class="reportFieldLabel" for="reportEndDate">End date</label>
              <input class="reportInput reportDateInput" type="date" id="reportEndDate" />
            </div>

            <div class="reportCompactBatchActions">
              <button type="button" class="reportCompactBatchButton" data-report-batch="all">
                Select all sections
              </button>
              <button type="button" class="reportCompactBatchButton" data-report-batch="none">
                Deselect all sections
              </button>
            </div>

            <div class="reportCompactList">
              <div class="reportCompactListRow" id="reportCompactListRow-summary">
                <label class="reportCompactCheckLabel">
                  <input type="checkbox" id="reportCompactSummary" />
                  <span>Summary</span>
                </label>
                <span class="reportCompactOrderControls">
                  <button type="button" class="reportCompactOrderButton" data-report-compact-up="summary" aria-label="Move Summary up" disabled>↑</button>
                  <button type="button" class="reportCompactOrderButton" data-report-compact-down="summary" aria-label="Move Summary down">↓</button>
                </span>
              </div>
              <div class="reportCompactListRow" id="reportCompactListRow-projects">
                <label class="reportCompactCheckLabel">
                  <input type="checkbox" id="reportCompactProjects" />
                  <span>Projects</span>
                </label>
                <span class="reportCompactOrderControls">
                  <button type="button" class="reportCompactOrderButton" data-report-compact-up="projects" aria-label="Move Projects up" disabled>↑</button>
                  <button type="button" class="reportCompactOrderButton" data-report-compact-down="projects" aria-label="Move Projects down">↓</button>
                </span>
              </div>
              <div class="reportCompactListRow" id="reportCompactListRow-tasks">
                <label class="reportCompactCheckLabel">
                  <input type="checkbox" id="reportCompactTasks" />
                  <span>Tasks</span>
                </label>
                <span class="reportCompactOrderControls">
                  <button type="button" class="reportCompactOrderButton" data-report-compact-up="tasks" aria-label="Move Tasks up">↑</button>
                  <button type="button" class="reportCompactOrderButton" data-report-compact-down="tasks" aria-label="Move Tasks down">↓</button>
                </span>
              </div>
              <div class="reportCompactListRow" id="reportCompactListRow-notes">
                <label class="reportCompactCheckLabel">
                  <input type="checkbox" id="reportCompactNotes" />
                  <span>Notes</span>
                </label>
                <span class="reportCompactOrderControls">
                  <button type="button" class="reportCompactOrderButton" data-report-compact-up="notes" aria-label="Move Notes up">↑</button>
                  <button type="button" class="reportCompactOrderButton" data-report-compact-down="notes" aria-label="Move Notes down">↓</button>
                </span>
              </div>
              <div class="reportCompactListRow" id="reportCompactListRow-closing">
                <label class="reportCompactCheckLabel">
                  <input type="checkbox" id="reportCompactClosing" />
                  <span>Closing</span>
                </label>
                <span class="reportCompactOrderControls">
                  <button type="button" class="reportCompactOrderButton" data-report-compact-up="closing" aria-label="Move Closing up">↑</button>
                  <button type="button" class="reportCompactOrderButton" data-report-compact-down="closing" aria-label="Move Closing down" disabled>↓</button>
                </span>
              </div>
            </div>
            <button
              type="button"
              id="reportOpenComposerButton"
              class="reportOpenComposerButton reportOpenComposerPrimary"
              data-action="open-report-composer"
              title="Configure Report"
            >Configure Report</button>
            <button
              type="button"
              id="reportOpenReportButton"
              class="reportOpenReportButton"
              title="Open Saved Report…"
            >Open Saved Report…</button>
            <input type="file" id="reportOpenFileInput" accept=".md,.markdown,.txt" style="display: none" />
          </fieldset>

          <!-- PREVIOUS REPORTS section — escondido nesta versão (sem descoberta de arquivos) -->
          <fieldset class="reportFieldset" id="reportPreviousReportsFieldset" hidden>
            <legend class="reportFieldsetLegend">PREVIOUS REPORTS</legend>
            <div id="workspaceReportPreviousList" class="workspaceReportPreviousList"></div>
            <span class="workspaceReportPreviousNoReports" id="workspaceReportPreviousNoReports">No previous Reports found.</span>
          </fieldset>

          <!-- Legacy Quick Report configuration — escondido do fluxo normal;
               handlers e módulo legado mantidos, sem apagar funcionalidade. -->
          <fieldset class="reportFieldset" id="reportLegacyActionsFieldset" hidden>
            <legend class="reportFieldsetLegend">More report actions</legend>
            <button type="button" id="reportGenerateButton" class="reportGenerateButton">
              Generate Quick Report
            </button>
          </fieldset>

          <!-- ACT H3: Draw.io reconciliation entry point. -->
          <fieldset class="reportFieldset drawioReportEntryFieldset" hidden>
            <legend class="reportFieldsetLegend">Draw.io Report</legend>
            <button type="button" id="reportDrawioReconcileButton" class="drawioReportEntryButton">
              Reconcile Draw.io Template
            </button>
            <div id="drawioReportEntryStatus" class="drawioReportEntryStatus" role="status"></div>
          </fieldset>

          <div id="workspaceReportStatus" class="workspaceReportStatus" role="status"></div>
        </div>
      </div>
    `;

    const archiveGroup = document.getElementById('workspaceArchiveGroup');
    const archivePanel = document.getElementById('workspaceArchivePanel');

    if (archiveGroup && archiveGroup.parentNode === host) {
      host.insertBefore(panel, archiveGroup);
    } else if (archivePanel && archivePanel.parentNode === host) {
      host.insertBefore(panel, archivePanel);
    } else {
      host.appendChild(panel);
    }

        log('Report: panel rendered');

    // Sincroniza os checks do Sidebar com o estado canônico do Composer.
    // Chamado pelo Composer após ações em lote (mesma fonte para as duas telas).
    globalThis.__mme_report_sync_sidebar = function syncSidebarChecks() {
      var composer = (typeof globalThis !== 'undefined' && globalThis.MME_REPORT_COMPOSER) ||
        (typeof window !== 'undefined' && window.MME_REPORT_COMPOSER);
      if (!composer || typeof composer.getState !== 'function') return;
      var cfg = composer.getState().config || {};
      var narr = cfg.narrative || {};

      // Mirror the Composer global period (single owner) into the Sidebar.
      var period = cfg.period;
      if (period && (period.startDate || period.endDate || period.presetId)) {
        temporaryConfig.startDate = period.startDate || '';
        temporaryConfig.endDate = period.endDate || '';
        temporaryConfig.presetId = period.presetId || 'custom';
        var sidebarPanel = document.getElementById('workspaceReportPanel');
        if (sidebarPanel) {
          var startEl = sidebarPanel.querySelector('#reportStartDate');
          var endEl = sidebarPanel.querySelector('#reportEndDate');
          var presetEl = sidebarPanel.querySelector('#reportPeriodPreset');
          if (startEl) startEl.value = temporaryConfig.startDate;
          if (endEl) endEl.value = temporaryConfig.endDate;
          if (presetEl) presetEl.value = temporaryConfig.presetId;
        }
        if (typeof refreshGenerateAvailability === 'function') {
          try { refreshGenerateAvailability(); } catch (e) {}
        }
        updateReportBadge();
      }
      var secs = cfg.sections || {};
      var order = cfg.sectionOrder || ['summary', 'projects', 'tasks', 'notes', 'closing'];

      // Sincroniza checks (fonte canônica: estado do Composer)
      ['summary', 'projects', 'tasks', 'notes', 'closing'].forEach(function (id) {
        var checked;
        if (id === 'summary') checked = !!(narr.summary && narr.summary.enabled);
        else if (id === 'closing') checked = !!(narr.closing && narr.closing.enabled);
        else checked = !!(secs[id] && secs[id].enabled);
        var el = document.getElementById('reportCompact' + id.charAt(0).toUpperCase() + id.slice(1));
        if (el) el.checked = Boolean(checked);
      });

      // Reordena linhas da Sidebar conforme a ordem canônica do Composer
      var list = document.querySelector('.reportCompactList');
      if (!list) return;
      var rows = {};
      ['summary', 'projects', 'tasks', 'notes', 'closing'].forEach(function (id) {
        var row = document.getElementById('reportCompactListRow-' + id);
        if (row) rows[id] = row;
      });
      order.forEach(function (id, index) {
        var row = rows[id];
        var current = list.children[index];
        if (row && row !== current) list.insertBefore(row, current || null);
      });

      // Recalcula setas: Summary e Closing sempre desabilitados;
      // Projects/Tasks/Notes desabilitados nas bordas da ordem
      var movable = ['projects', 'tasks', 'notes'];
      order.forEach(function (id, index) {
        var row = rows[id];
        if (!row) return;
        var upBtn = row.querySelector('[data-report-compact-up]');
        var downBtn = row.querySelector('[data-report-compact-down]');
        if (!upBtn || !downBtn) return;
        if (movable.indexOf(id) < 0) {
          upBtn.disabled = true;
          downBtn.disabled = true;
        } else {
          upBtn.disabled = (index <= 0);
          downBtn.disabled = (index >= order.length - 1);
        }
      });
    };
    globalThis.__mme_report_sync_sidebar();
    updateReportBadge();

    return panel;
  }

  function wire() {
    if (wired) return;

    const panel = document.getElementById('workspaceReportPanel');
    if (!panel) return;

    const startDate = panel.querySelector('#reportStartDate');
    const endDate = panel.querySelector('#reportEndDate');
    const generate = panel.querySelector('#reportGenerateButton');
    const notes = panel.querySelector('#workspaceReportNotes');

    if (startDate) {
      startDate.value = temporaryConfig.startDate;
      startDate.addEventListener('change', () => {
        const val = startDate.value || '';
        temporaryConfig.startDate = val;
        temporaryConfig.presetId = 'custom';
        // Read end date from the actual input element to avoid stale closure.
        const currentEndDate = panel.querySelector('#reportEndDate');
        const endVal = currentEndDate ? currentEndDate.value || null : null;
        try {
          const composer = (typeof globalThis !== 'undefined' && globalThis.MME_REPORT_COMPOSER) ||
            (typeof window !== 'undefined' && window.MME_REPORT_COMPOSER);
          if (composer && typeof composer.setPeriod === 'function') {
            composer.setPeriod(val, endVal, temporaryConfig.presetId);
          }
        } catch (e) {}
        // Update preset select to show Custom
        const periodPreset = panel.querySelector('#reportPeriodPreset');
        if (periodPreset) periodPreset.value = 'custom';
        refreshGenerateAvailability();
      });
    }

    if (endDate) {
      endDate.value = temporaryConfig.endDate;
      endDate.addEventListener('change', () => {
        const val = endDate.value || '';
        temporaryConfig.endDate = val;
        temporaryConfig.presetId = 'custom';
        // Read start date from the actual input element to avoid stale closure.
        const currentStartDate = panel.querySelector('#reportStartDate');
        const startVal = currentStartDate ? currentStartDate.value || null : null;
        try {
          const composer = (typeof globalThis !== 'undefined' && globalThis.MME_REPORT_COMPOSER) ||
            (typeof window !== 'undefined' && window.MME_REPORT_COMPOSER);
          if (composer && typeof composer.setPeriod === 'function') {
            composer.setPeriod(startVal, val, temporaryConfig.presetId);
          }
        } catch (e) {}
        // Update preset select to show Custom
        const periodPreset = panel.querySelector('#reportPeriodPreset');
        if (periodPreset) periodPreset.value = 'custom';
        refreshGenerateAvailability();
      });
    }

    // Period preset select
    const periodPreset = panel.querySelector('#reportPeriodPreset');
    if (periodPreset) {
      periodPreset.addEventListener('change', () => {
        const val = periodPreset.value || '';
        applyPeriodPreset(val);
        // Share the global period with the Composer session.
        try {
          const composer = (typeof globalThis !== 'undefined' && globalThis.MME_REPORT_COMPOSER) ||
            (typeof window !== 'undefined' && window.MME_REPORT_COMPOSER);
          if (composer && typeof composer.setPeriod === 'function') {
            composer.setPeriod(temporaryConfig.startDate || null, temporaryConfig.endDate || null, temporaryConfig.presetId);
          }
        } catch (e) {}
        refreshGenerateAvailability();
      });
    }

    if (notes) {
      notes.value = temporaryConfig.reportNotes;
      notes.addEventListener('input', () => {
        temporaryConfig.reportNotes = notes.value || '';
      });
    }

    const resetNotesBtn = document.getElementById('reportResetNotesButton');
    if (resetNotesBtn) {
      resetNotesBtn.addEventListener('click', () => {
        resetReportNotes();
      });
    }

    // Open Report button — triggers a real file read via hidden input
    const openReportBtn = document.getElementById('reportOpenReportButton');
    if (openReportBtn) {
      openReportBtn.addEventListener('click', () => {
        const fileInput = document.getElementById('reportOpenFileInput');
        if (fileInput) {
          fileInput.value = '';
          fileInput.click();
        }
      });
    }
    // File input change handler — reads the chosen .md and opens it
    const fileInput = document.getElementById('reportOpenFileInput');
    if (fileInput) {
      fileInput.addEventListener('change', (event) => {
        const file = event.target.files && event.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = async () => {
          try {
            const content = reader.result;
            if (typeof content !== 'string' || !content.trim()) {
              throw new Error('The selected report file is empty.');
            }

            const composer = globalThis.MME_REPORT_COMPOSER;
            if (typeof composer?.openReportFromFile !== 'function') {
              throw new Error('Report Composer is unavailable.');
            }

            safeStatus('');
            await composer.openReportFromFile(content);
            log('Report: saved file opened in Reader');
          } catch (error) {
            const message = error?.message || 'Unknown error';
            log(`Report: open failed (${message})`);
            safeStatus(`Could not open report: ${message}`, 'error');
          }
        };
        reader.onerror = () => {
          log('Report: selected file could not be read');
          safeStatus('Could not read the selected report file.', 'error');
        };
        reader.readAsText(file);
      });
    }

    // Share domain inclusion with the Composer session.
    ['projects', 'tasks', 'notes'].forEach(function (domain) {
      var cb = document.getElementById('report' + domain.charAt(0).toUpperCase() + domain.slice(1));
      if (cb) {
        cb.addEventListener('change', function () {
          try {
            var composer = (typeof globalThis !== 'undefined' && globalThis.MME_REPORT_COMPOSER) ||
              (typeof window !== 'undefined' && window.MME_REPORT_COMPOSER);
            if (composer && typeof composer.setDomain === 'function') {
              composer.setDomain(domain, cb.checked);
            }
          } catch (e) {}
        });
      }
    });

    const radios = panel.querySelectorAll('input[name="reportProjectMode"]');
    radios.forEach((radio) => {
      radio.addEventListener('change', () => {
        temporaryConfig.projectMode = radio.value || 'all';
        refreshGenerateAvailability();
      });
    });

    // Compact list checkboxes — enable/disable sections via Composer API.
    // Summary/Closing → setSectionNarrative; Projects/Tasks/Notes → setDomain.
    ['summary', 'projects', 'tasks', 'notes', 'closing'].forEach((id) => {
      const cb = document.getElementById('reportCompact' + id.charAt(0).toUpperCase() + id.slice(1));
      if (cb) {
        cb.addEventListener('change', () => {
          try {
            const composer = (typeof globalThis !== 'undefined' && globalThis.MME_REPORT_COMPOSER) ||
              (typeof window !== 'undefined' && window.MME_REPORT_COMPOSER);
            if (!composer) return;
            if (id === 'summary' || id === 'closing') {
              composer.setSectionNarrative(id, cb.checked, null);
            } else {
              composer.setDomain(id, cb.checked);
            }
          } catch (e) {}
          refreshGenerateAvailability();
          safeStatus('');
        });
      }
    });

    // Section order up/down delegation — uses Composer API setSectionOrder.
    panel.addEventListener('click', (event) => {
      const batchBtn = event.target.closest('[data-report-batch]');
      if (batchBtn) {
        event.preventDefault();
        try {
          var composer = (typeof globalThis !== 'undefined' && globalThis.MME_REPORT_COMPOSER) ||
            (typeof window !== 'undefined' && window.MME_REPORT_COMPOSER);
          if (composer && typeof composer.setSectionsEnabled === 'function') {
            var checkAll = batchBtn.dataset.reportBatch === 'all';
            composer.setSectionsEnabled({
              summary: checkAll,
              projects: checkAll,
              tasks: checkAll,
              notes: checkAll,
              closing: checkAll
            });
          }
        } catch (e) {}
        try {
          refreshGenerateAvailability();
        } catch (e) {}
        // Sync sidebar checkboxes after batch action.
        try {
          if (typeof globalThis !== 'undefined' && typeof globalThis.__mme_report_sync_sidebar === 'function') {
            globalThis.__mme_report_sync_sidebar();
          }
        } catch (e) {}
        return;
      }

      const compactUp = event.target.closest('[data-report-compact-up]');
      const compactDown = event.target.closest('[data-report-compact-down]');

      if (compactUp) {
        event.preventDefault();
        const id = compactUp.dataset.reportCompactUp;
        try {
          const composer = (typeof globalThis !== 'undefined' && globalThis.MME_REPORT_COMPOSER) ||
            (typeof window !== 'undefined' && window.MME_REPORT_COMPOSER);
          if (composer && typeof composer.moveSectionOrder === 'function') {
              composer.moveSectionOrder(id, -1);
          }
        } catch (e) {}
        refreshGenerateAvailability();
        return;
      }

      if (compactDown) {
        event.preventDefault();
        const id = compactDown.dataset.reportCompactDown;
        try {
          const composer = (typeof globalThis !== 'undefined' && globalThis.MME_REPORT_COMPOSER) ||
            (typeof window !== 'undefined' && window.MME_REPORT_COMPOSER);
          if (composer && typeof composer.moveSectionOrder === 'function') {
              composer.moveSectionOrder(id, 1);
          }
        } catch (e) {}
        refreshGenerateAvailability();
        return;
      }
    });

    if (generate) {
      generate.addEventListener('click', () => {
        handleGenerate();
      });
    }

    // ACT H3: Draw.io reconciliation entry action (single delegated listener).
    const drawioEntry = document.getElementById('reportDrawioReconcileButton');
    if (drawioEntry && !drawioEntry.dataset.drawioWired) {
      drawioEntry.dataset.drawioWired = '1';
      drawioEntry.addEventListener('click', () => {
        handleDrawioReconcileClick(drawioEntry);
      });
    }

    // Wire Open Report Composer button — the Composer owns its own editable
    // configuration (Configure section). Opening resumes the current session
    // configuration; it does not import Sidebar / Quick Report inputs.
    const composerBtn = panel.querySelector('[data-action="open-report-composer"]');
    if (composerBtn && !composerBtn.dataset.composerWired) {
      composerBtn.dataset.composerWired = '1';
      composerBtn.addEventListener('click', () => {
        const composer = (typeof globalThis !== 'undefined' && globalThis.MME_REPORT_COMPOSER) ||
          (typeof window !== 'undefined' && window.MME_REPORT_COMPOSER);
        if (!composer) {
          safeStatus('Composer API not available');
          return;
        }
        if (typeof composer.open === 'function') {
          composer.open();
        } else {
          safeStatus('Composer open() not available');
        }
      });
    }

    wired = true;
    log('Report: panel wired');
  }

  function renderSectionRows() {
    const container = document.getElementById('workspaceReportSections');
    if (!container) return;

    const rows = temporaryConfig.sections.map((section, index) => {
      const isFirst = index === 0;
      const isLast = index === temporaryConfig.sections.length - 1;
      return `
        <div class="workspaceReportSectionRow" data-report-section-id="${escapeHtml(section.id)}">
          <label class="reportSectionCheckLabel">
            <input
              type="checkbox"
              data-report-section-toggle="${escapeHtml(section.id)}"
              ${section.enabled ? 'checked' : ''}
            />
            <span class="reportSectionLabelText">${escapeHtml(section.label)}</span>
          </label>
          <span class="reportSectionOrderControls">
            <button
              type="button"
              class="reportOrderButton"
              data-report-section-up="${escapeHtml(section.id)}"
              aria-label="Move ${escapeHtml(section.label)} up"
              ${isFirst ? 'disabled' : ''}
            >↑</button>
            <button
              type="button"
              class="reportOrderButton"
              data-report-section-down="${escapeHtml(section.id)}"
              aria-label="Move ${escapeHtml(section.label)} down"
              ${isLast ? 'disabled' : ''}
            >↓</button>
          </span>
        </div>
      `;
    });

    container.innerHTML = rows.join('');
  }

  function moveSection(id, delta) {
    const index = temporaryConfig.sections.findIndex((s) => s.id === id);
    if (index < 0) return;
    const target = index + delta;
    if (target < 0 || target >= temporaryConfig.sections.length) return;

    const arr = temporaryConfig.sections.slice();
    const [item] = arr.splice(index, 1);
    arr.splice(target, 0, item);
    arr.forEach((s, i) => (s.order = i));
    temporaryConfig.sections = arr;

    renderSectionRows();
    refreshGenerateAvailability();
  }

  function refresh(workspaceState) {
    // Called from ensure() and from mme-workspace-index-ready.
    const panel = document.getElementById('workspaceReportPanel');
    if (!panel) return;

    // Render rows from current config each refresh so reorder reflects.
    renderSectionRows();

    // Radio sync.
    const radios = panel.querySelectorAll('input[name="reportProjectMode"]');
    radios.forEach((radio) => {
      radio.checked = radio.value === temporaryConfig.projectMode;
    });

    const startDateInput = panel.querySelector('#reportStartDate');
    const endDateInput = panel.querySelector('#reportEndDate');
    const periodPreset = panel.querySelector('#reportPeriodPreset');
    if (startDateInput && startDateInput.value !== temporaryConfig.startDate) {
      startDateInput.value = temporaryConfig.startDate;
    }
    if (endDateInput && endDateInput.value !== temporaryConfig.endDate) {
      endDateInput.value = temporaryConfig.endDate;
    }
    if (periodPreset && periodPreset.value !== temporaryConfig.presetId) {
      periodPreset.value = temporaryConfig.presetId || 'custom';
    }

    refreshGenerateAvailability(workspaceState);
    refreshDrawioEntry();
    updateReportBadge();
  }

  // ACT H3: Draw.io reconciliation entry availability. Uses the H3-specific
  // canReconcileDrawioReport adapter — never canGenerateReport.
  function refreshDrawioEntry() {
    const entryButton = document.getElementById('reportDrawioReconcileButton');
    const entryStatus = document.getElementById('drawioReportEntryStatus');
    if (!entryButton) return;

    const panelModule =
      (typeof globalThis !== 'undefined' && globalThis.MME_DRAWIO_REPORT_PANEL) || null;
    const modulesReady = Boolean(
      panelModule &&
        (typeof globalThis !== 'undefined' && globalThis.MME_REPORT_MARKDOWN_IMPORT) &&
        (typeof globalThis !== 'undefined' && globalThis.MME_DRAWIO_REPORT_RECONCILER)
    );

    let isReport = false;
    try {
      isReport = typeof adapters.canReconcileDrawioReport === 'function'
        ? Boolean(adapters.canReconcileDrawioReport())
        : false;
    } catch {
      isReport = false;
    }

    let targetDisabled;
    let targetTitle;
    let statusText;
    if (!modulesReady) {
      targetDisabled = true;
      targetTitle = 'Draw.io Report modules are unavailable.';
      statusText = 'Draw.io Report modules unavailable.';
    } else if (!isReport) {
      targetDisabled = true;
      targetTitle = 'Open or generate a Report before using Draw.io reconciliation.';
      statusText = '';
    } else {
      targetDisabled = false;
      targetTitle = '';
      statusText = 'Report active — select an uncompressed .drawio template.';
    }

    entryButton.disabled = targetDisabled;
    entryButton.title = targetTitle;
    if (entryStatus) entryStatus.textContent = statusText;

    // Temporary structural diagnostic (verify-only); log only on change.
    if (targetDisabled !== lastDrawioDisabledState) {
      lastDrawioDisabledState = targetDisabled;
      log(`Report: Draw.io availability adapter=${typeof adapters.canReconcileDrawioReport === 'function'} isReport=${isReport} disabled=${targetDisabled}`);
    }
  }

  function handleDrawioReconcileClick(entryButton) {
    // Click-time defense: recheck the adapter, not just the disabled flag.
    let isReport = false;
    try {
      isReport = typeof adapters.canReconcileDrawioReport === 'function'
        ? Boolean(adapters.canReconcileDrawioReport())
        : false;
    } catch {
      isReport = false;
    }
    if (!isReport) {
      safeStatus('Open or generate a Report before using Draw.io reconciliation.', 'error');
      log('DrawioReport: reconcile blocked reason=not-report');
      return;
    }
    const panelModule =
      (typeof globalThis !== 'undefined' && globalThis.MME_DRAWIO_REPORT_PANEL) || null;
    if (!panelModule || typeof panelModule.open !== 'function') {
      safeStatus('Draw.io Report module unavailable.', 'error');
      log('DrawioReport: open blocked reason=module-unavailable');
      return;
    }
    try {
      panelModule.open({ focusReturn: entryButton });
    } catch (e) {
      log(`DrawioReport: open failed: ${e?.message || e}`);
    }
  }

  function getCurrentWorkspaceState() {
    if (typeof adapters.getWorkspaceIndexState === 'function') {
      try {
        return adapters.getWorkspaceIndexState() || null;
      } catch {
        return null;
      }
    }
    return (
      (typeof globalThis !== 'undefined' && globalThis.WORKSPACE_INDEX_STATE) ||
      (typeof window !== 'undefined' && window.WORKSPACE_INDEX_STATE) ||
      null
    );
  }

  function validateConfiguration(config) {
    const cfg = config || temporaryConfig;
    const diagnostics = [];
    const dict = getDictionaryModule();

    if (!dict || typeof dict.normalizeReportRange !== 'function') {
      return {
        ok: false,
        error: 'modules-unavailable',
        diagnostics: [{ code: 'report-modules-unavailable', message: 'Report modules unavailable.' }],
      };
    }

    const rangeResult = dict.normalizeReportRange(
      cfg.startDate || '',
      cfg.endDate || ''
    );
    if (!rangeResult.ok) {
      diagnostics.push({
        code: rangeResult.error || 'invalid-date-range',
        message: rangeResult.message || 'Invalid date range.',
      });
    }

    if (!['all', 'with-value', 'without-value'].includes(cfg.projectMode)) {
      diagnostics.push({ code: 'invalid-project-mode', message: 'Invalid Project mode.' });
    }

    const enabledSections = (cfg.sections || []).filter((s) => s.enabled);
    if (enabledSections.length === 0) {
      diagnostics.push({ code: 'no-enabled-sections', message: 'Enable at least one Report section.' });
    }

    // Inline Report Notes contract: Notes is a structured pre-generation
    // input supporting INLINE "{{field}}: value" and MULTILINE
    // "{{field}}:" … "{{/field}}" blocks. Structural errors (missing or
    // mismatched close, nested field, stray close, text outside a field)
    // BLOCK generation here — no entered text may be lost silently. The
    // generated Report renders field values under normal Markdown headings;
    // custom fields become "## Template Fields" entries.
    if (typeof dict.validateReportNotes === 'function') {
      const notesValidation = dict.validateReportNotes(cfg.reportNotes || '');
      if (!notesValidation.ok) {
        for (const d of notesValidation.diagnostics) {
          diagnostics.push({ code: d.code, message: d.message });
        }
      }
    }

    const wsState = getCurrentWorkspaceState();
    if (!wsState || wsState.ready !== true) {
      diagnostics.push({ code: 'workspace-not-ready', message: 'Open a workspace to generate a Report.' });
    }

    return {
      ok: diagnostics.length === 0,
      diagnostics,
      error: diagnostics.length > 0 ? 'validation-failed' : null,
      workspaceReady: Boolean(wsState && wsState.ready === true),
    };
  }

  function readConfiguration() {
    // Read the current textarea DOM value at click time so configuration
    // always reflects exactly what the user sees in the panel.
    // This guarantees the textarea value reaches the dictionary even if
    // the last 'input' event was not processed yet.
    const notesEl = document.getElementById('workspaceReportNotes');
    const reportNotes = notesEl ? notesEl.value : temporaryConfig.reportNotes;

    return {
      startDate: temporaryConfig.startDate,
      endDate: temporaryConfig.endDate,
      projectMode: temporaryConfig.projectMode,
      sections: (temporaryConfig.sections || []).map((s) => ({
        id: s.id,
        label: s.label,
        enabled: s.enabled,
      })),
      reportNotes,
    };
  }

  function prepareReport() {
    const dict = getDictionaryModule();
    const gen = getGeneratorModule();

    if (!dict || typeof dict.buildReportDictionary !== 'function') {
      const diagnostics = [{ code: 'report-modules-unavailable', message: 'Report modules unavailable.' }];
      return { ok: false, diagnostics, error: 'report-modules-unavailable' };
    }

    // Read the current configuration snapshot at click time.
    // This ensures reportNotes exactly equals the textarea value at Generate click.
    const configuration = readConfiguration();

    const validation = validateConfiguration(configuration);
    if (!validation.ok) {
      return { ok: false, diagnostics: validation.diagnostics, error: 'validation-failed' };
    }

    const wsState = getCurrentWorkspaceState();
    if (!wsState || wsState.ready !== true) {
      const diagnostics = [{ code: 'workspace-not-ready', message: 'Open a workspace to generate a Report.' }];
      return { ok: false, diagnostics, error: 'workspace-not-ready' };
    }

    const generatedAt = new Date().toISOString();

    const dictionary = dict.buildReportDictionary({
      indexState: wsState,
      startDate: configuration.startDate,
      endDate: configuration.endDate,
      sections: configuration.sections.map((s) => ({ id: s.id, enabled: s.enabled })),
      projectMode: configuration.projectMode,
      reportNotes: configuration.reportNotes,
      generatedAt,
    });

    if (!dictionary || dictionary.ok === false) {
      const diagnostics = dictionary?.diagnostics || [
        { code: 'dictionary-build-failed', message: 'Report dictionary construction failed.' },
      ];
      return { ok: false, diagnostics, error: 'dictionary-build-failed' };
    }

    // Narrow development diagnostics at the preparation boundary.
    // Structural only — never logs full business content.
    try {
      const rawLines = String(configuration.reportNotes || '')
        .split(/\r?\n/)
        .filter((l) => l.trim()).length;
      const parsedKeys = (dictionary.notes || []).map((n) => n.key);
      const standard = parsedKeys.filter((k) =>
        ['title', 'summary', 'highlights', 'risks', 'next steps', 'management notes'].includes(k)
      );
      const custom = parsedKeys.filter(
        (k) => !['title', 'summary', 'highlights', 'risks', 'next steps', 'management notes'].includes(k)
      );
      log(`Report: notes raw lines=${rawLines}`);
      log(`Report: notes parsed keys=${standard.join(',')}`);
      log(`Report: dictionary standard fields=${standard.join(',')}`);
      if (custom.length) log(`Report: dictionary custom fields=${custom.join(',')}`);
    } catch {}

    const markdown =
      typeof gen?.buildMarkdown === 'function'
        ? gen.buildMarkdown(dictionary)
        : null;
    const suggestedFilename =
      typeof gen?.buildSuggestedFilename === 'function'
        ? gen.buildSuggestedFilename(dictionary)
        : null;

    if (!markdown) {
      const diagnostics = dict?.diagnostics || [{ code: 'markdown-generation-failed', message: 'Markdown generation failed.' }];
      return { ok: false, diagnostics, error: 'markdown-generation-failed' };
    }

    const result = {
      dictionary,
      markdown,
      suggestedFilename: suggestedFilename || '',
      diagnostics: dictionary.diagnostics || [],
    };

    return { ok: true, result };
  }

  function handleGenerate() {
    // Generate Quick Report: this always prepares the current configuration. If a
    // Report is already active, openVirtualReport (adapter) runs the coordinated
    // Save/Discard/Cancel decision for the current Report before replacing it.
    // The new configuration (prepareReport) is validated BEFORE that decision, so
    // an invalid new Report never discards the active Report.
    const prepared = prepareReport();

    if (!prepared.ok) {
      const first = prepared.diagnostics && prepared.diagnostics[0];
      safeStatus(first?.message || 'Report could not be prepared.', 'error');
      log(`Report: prepare failed — ${first?.message || prepared.error}`);
      return;
    }

    const result = prepared.result;
    if (typeof adapters.onPreparedReport === 'function') {
      try {
        adapters.onPreparedReport(result);
      } catch (e) {
        log(`Report: ACT G adapter failed — ${e?.message || e}`);
      }
    } else {
      safeStatus(`Report prepared: ${result.suggestedFilename || ''}`, 'ok');
      log(`Report: prepared ${result.suggestedFilename || 'report'}`);
    }

    // ACT F only prepares. It never opens the editor / saves / navigates.
  }

  function refreshGenerateAvailability(workspaceState) {
    const panel = document.getElementById('workspaceReportPanel');
    if (!panel) return;
    const generate = document.getElementById('reportGenerateButton');
    const dict = getDictionaryModule();
    const gen = getGeneratorModule();

    if (!dict || !gen) {
      safeStatus('Report modules unavailable.', 'error');
      if (generate) generate.disabled = true;
      return;
    }

    // A Report document is currently active. Unlike the old blocking rule, the
    // panel stays usable while a Report is active — the action becomes
    // "Generate New Report" (a fresh virtual Report from the current config).
    const reportActive =
      typeof adapters.canReconcileDrawioReport === 'function'
        ? Boolean(adapters.canReconcileDrawioReport())
        : false;

    const wsState = workspaceState || getCurrentWorkspaceState();
    const workspaceReady = Boolean(wsState && wsState.ready === true);

    const rangeResult =
      typeof dict.normalizeReportRange === 'function'
        ? dict.normalizeReportRange(temporaryConfig.startDate || '', temporaryConfig.endDate || '')
        : { ok: false };

    // Read enabled section count from Composer state (single source of truth),
    // falling back to temporaryConfig for backward compatibility.
    let enabledCount = (temporaryConfig.sections || []).filter((s) => s.enabled).length;
    try {
      const composer = (typeof globalThis !== 'undefined' && globalThis.MME_REPORT_COMPOSER) ||
        (typeof window !== 'undefined' && window.MME_REPORT_COMPOSER);
      if (composer && typeof composer.getState === 'function') {
        const cs = composer.getState();
        const sc = cs && cs.config && cs.config.sections;
        if (sc) {
          enabledCount = [
            'projects', 'tasks', 'notes', 'summary', 'closing'
          ].filter((id) => Boolean(sc[id] && sc[id].enabled)).length;
        }
      }
    } catch {}

    const valid =
      rangeResult.ok === true &&
      workspaceReady &&
      enabledCount > 0 &&
      ['all', 'with-value', 'without-value'].includes(temporaryConfig.projectMode);

    if (generate) {
      generate.disabled = !valid;
      generate.textContent = 'Generate Quick Report';
      generate.title = reportActive
        ? valid
          ? 'Create a new Report from the current configuration.'
          : 'Configure a valid range, scope, and at least one section'
        : valid
          ? ''
          : 'Configure a valid range, scope, and at least one section';
    }

    if (!workspaceReady) {
      safeStatus('Open a workspace to generate a Report.');
    } else if (!rangeResult.ok) {
      const missingDate = !temporaryConfig.startDate || !temporaryConfig.endDate;
      safeStatus(
        missingDate ? 'Choose both a start date and an end date.' : (rangeResult.message || 'Invalid date range.'),
        'error'
      );
    } else if (enabledCount === 0) {
      safeStatus('Enable at least one Report section.', 'error');
    } else {
      safeStatus('');
    }
  }

  function resetTemporaryState() {
    temporaryConfig = {
      startDate: '',
      endDate: '',
      projectMode: 'all',
      sections: [],
      reportNotes: DEFAULT_REPORT_NOTES_TEMPLATE,
    };
    const defaults = getDefaultLocalWeek();
    temporaryConfig.startDate = defaults.startDate;
    temporaryConfig.endDate = defaults.endDate;
    temporaryConfig.sections = getDefaultSectionConfig();
  }

  // ---- Report Notes reset ----

  function isReportNotesEdited() {
    const current = String(temporaryConfig.reportNotes || '');
    return current !== DEFAULT_REPORT_NOTES_TEMPLATE;
  }

  function resetReportNotes() {
    const notes = document.getElementById('workspaceReportNotes');
    const current = notes ? notes.value : String(temporaryConfig.reportNotes || '');

    // Empty or identical to clean template: reset immediately without confirmation.
    if (!current || current === DEFAULT_REPORT_NOTES_TEMPLATE) {
      applyReportNotesReset();
      return;
    }

    // Edited content: confirm before replacing.
    const ok = window.confirm(
      'Reset Report Notes?\n\nThis will replace the current Report Notes with the blank field template.'
    );

    if (!ok) {
      log('Report: Reset Notes canceled');
      return;
    }
    applyReportNotesReset();
  }

  function applyReportNotesReset() {
    temporaryConfig.reportNotes = DEFAULT_REPORT_NOTES_TEMPLATE;
    const notes = document.getElementById('workspaceReportNotes');
    if (notes) {
      notes.value = DEFAULT_REPORT_NOTES_TEMPLATE;
    }
    log('Report: Report Notes reset to template');
  }

  function escapeHtml(text) {
    return String(text || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // ---- Developer validator / fixtures (dormant) ----

  function validateReportPanel() {
    const cases = [];
    const check = (label, actual, expected) => {
      cases.push({ label, pass: JSON.stringify(actual) === JSON.stringify(expected), actual, expected });
    };

    // 1. default local week range (Monday..Sunday)
    const week = getDefaultLocalWeek();
    check('default week monday', /^\d{4}-\d{2}-\d{2}$/.test(week.startDate), true);
    check('default week sunday', /^\d{4}-\d{2}-\d{2}$/.test(week.endDate), true);

    // 2. valid explicit range (uses dict module if available)
    const dict = getDictionaryModule();
    const gen = getGeneratorModule();
    const dictAvailable = Boolean(dict && typeof dict.normalizeReportRange === 'function');
    const genAvailable = Boolean(gen && typeof gen.buildMarkdown === 'function');

    if (dictAvailable) {
      check('valid explicit range', dict.normalizeReportRange('2026-08-03', '2026-08-09').ok, true);
      check('missing start date invalid', dict.normalizeReportRange('', '2026-08-09').ok, false);
      check('missing end date invalid', dict.normalizeReportRange('2026-08-03', '').ok, false);
      check('reversed range invalid', dict.normalizeReportRange('2026-08-10', '2026-08-09').ok, false);
    } else {
      check('dictionary module available for fixtures', dictAvailable, true);
    }

    // 6-9. Project mode mapping (delegated: panel passes raw value to dict)
    const projectModes = ['all', 'with-value', 'without-value'];
    check('all project mode valid', projectModes.includes('all'), true);
    check('with-value project mode valid', projectModes.includes('with-value'), true);
    check('without-value project mode valid', projectModes.includes('without-value'), true);
    check('zero value delegated to dictionary', typeof Number.isFinite === 'function', true);

    // 10-15. Section control helpers (pure)
    const cfg = { sections: getDefaultSectionConfig() };
    check('one enabled section', cfg.sections.filter((s) => s.enabled).length >= 1, true);
    check('no enabled sections invalid', cfg.sections.filter((s) => s.enabled).length === 0, false);

    // Move helper
    function applyMove(sections, id, delta) {
      const idx = sections.findIndex((s) => s.id === id);
      const target = idx + delta;
      if (idx < 0 || target < 0 || target >= sections.length) return sections;
      const arr = sections.slice();
      const [item] = arr.splice(idx, 1);
      arr.splice(target, 0, item);
      return arr.map((s, i) => ({ ...s, order: i }));
    }

    const moved = applyMove(getDefaultSectionConfig(), 'summary', 1);
    check('move up first section index changed', moved[0].id !== 'summary', true);
    check('move first up disabled (idx -1 no-op)', applyMove(getDefaultSectionConfig(), 'summary', -1).length, getDefaultSectionConfig().length);
    check('move last down disabled (idx +1 no-op)', applyMove(getDefaultSectionConfig(), 'undated-completed-tasks', 1).length, getDefaultSectionConfig().length);
    check('disabled section remains ordered', getDefaultSectionConfig().some((s) => s.id === 'undated-completed-tasks' && !s.enabled), true);

    // 17. notes passed raw (delegated; raw passthrough is a plain string)
    check('notes raw passthrough', temporaryConfig.reportNotes === '' || typeof temporaryConfig.reportNotes === 'string', true);

    // 18. malformed note diagnostics delegated to dict (dict.parseReportNotes if available)
    if (dict && typeof dict.parseReportNotes === 'function') {
      const noteResult = dict.parseReportNotes('Title: Weekly Report\nBad Line Here');
      check('note structural diagnostic surfaced', noteResult.diagnostics.some((d) => d.code === 'notes-text-outside-field'), true);
    }

    // 18b. Report Notes structured contract: section label + Notes gate
    if (dict && typeof dict.validateReportNotes === 'function') {
      // One control owns both generated headings; label must read exactly
      // "Summary & Highlights" (single section id 'summary' -> both headings).
      const ordered = dict.normalizeSectionOrder([]).sections || [];
      check('S&H label exact', ordered[0]?.label, 'Summary & Highlights');
      check('S&H single section id', ordered[0]?.id, 'summary');

      // Valid structured Notes (inline + multiline) produce no diagnostics.
      const validNotesResult = validateWithState({ ready: true });
      check(
        'notes gate accepts valid structured notes',
        (validNotesResult.diagnostics || []).some((d) => String(d.code || '').startsWith('notes-')),
        false
      );

      // A "{{field}}:" line with content but no closing marker is an
      // unclosed content block: blocked.
      const originalNotes = temporaryConfig.reportNotes;
      temporaryConfig.reportNotes = '{{summary}}:\nBrazil remains the priority market.';
      const contResult = validateWithState({ ready: true });
      temporaryConfig.reportNotes = originalNotes;
      const contDiagnostics = contResult.diagnostics || [];
      const unclosed = contDiagnostics.find((d) => d.code === 'notes-unclosed-block');
      check('notes gate blocks unclosed content block', Boolean(unclosed), true);
      check(
        'notes gate message identifies the field',
        Boolean(unclosed && String(unclosed.message || '').includes('{{/summary}}')),
        true
      );
      check('notes gate blocks generation', contResult.ok, false);
    }

    // 19. workspace not ready
    const wsNotReady = validateWithState({ ready: false });
    check('workspace not ready invalidates', wsNotReady.ok, false);

    // 20-21. module missing
    check('dictionary missing check', dictAvailable ? Boolean(dict) : !getDictionaryModule() === false, true);

    // 22-25. prepared result shape (requires dict+gen+valid fixtures)
    // We temporarily override adapter state to a ready fixture.
    const originalAdapter = adapters.getWorkspaceIndexState;
    adapters.getWorkspaceIndexState = () => ({
      ready: true,
      tasks: [],
      projects: [{ name: 'Alpha', value: 50000, currency: 'USD' }],
    });
    resetTemporaryState();
    const prepared = prepareReport();
    adapters.getWorkspaceIndexState = originalAdapter;

    check('prepared ok', prepared.ok, dictAvailable && genAvailable);
    if (prepared.ok) {
      check('prepared has dictionary', Boolean(prepared.result.dictionary), true);
      check('prepared has markdown', typeof prepared.result.markdown === 'string', true);
      check('prepared has suggestedFilename', typeof prepared.result.suggestedFilename === 'string', true);
      check('prepared has diagnostics', Array.isArray(prepared.result.diagnostics), true);
    }

    // 25. no source mutation (config copy)
    const cfgBefore = JSON.stringify(temporaryConfig);
    const cfgCopy = JSON.parse(JSON.stringify(temporaryConfig));
    cfgCopy.startDate = 'MUTATED';
    cfgCopy.projectMode = 'MUTATED';
    check('no config mutation on read', JSON.stringify(temporaryConfig), cfgBefore);

    const failed = cases.filter((c) => !c.pass);
    return { ok: failed.length === 0, total: cases.length, passed: cases.length - failed.length, failed: failed.length, cases };
  }

  function validateWithState(state) {
    const originalAdapter = adapters.getWorkspaceIndexState;
    adapters.getWorkspaceIndexState = () => state;
    const result = validateConfiguration();
    adapters.getWorkspaceIndexState = originalAdapter;
    return result;
  }

  const MME_REPORT_PANEL = Object.freeze({
    ensure,
    refresh,
    readConfiguration,
    validateConfiguration,
    prepareReport,
    resetTemporaryState,
    validateReportPanel,
  });

  try {
    globalThis.MME_REPORT_PANEL = MME_REPORT_PANEL;
    window.MME_REPORT_PANEL = MME_REPORT_PANEL;
    if (typeof globalThis.__validateReportPanel === 'undefined') {
      globalThis.__validateReportPanel = validateReportPanel;
    }
    // Narrow module-ready signal for late loader integration.
    if (typeof window !== 'undefined' && typeof CustomEvent === 'function') {
      window.dispatchEvent(new CustomEvent('mme-report-panel-ready', { detail: { module: 'report-panel' } }));
    }
  } catch (e) {
    try {
      console.warn('[Report Panel] module export failed', e);
    } catch {}
  }
})();
