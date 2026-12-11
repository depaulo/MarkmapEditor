// @ts-nocheck
// Report period presets — single source of truth for Sidebar and Configure.
// No ES module imports; loads via script-loader before report-composer and report-panel.

(function () {
  'use strict';

  // Clock source: real local date in production.
  // Tests can inject a fixed date via the `now` argument to computePresetRange/findPresetForRange.
  function getNow() {
    return new Date();
  }

  // Inclusive boundaries: startDate <= recordDate <= endDate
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

  function formatIsoDate(dt) {
    var y = dt.getFullYear();
    var mo = String(dt.getMonth() + 1).padStart(2, '0');
    var d = String(dt.getDate()).padStart(2, '0');
    return y + '-' + mo + '-' + d;
  }

  // Compute a preset range from a captured 'now'. Returns {startDate, endDate} ISO strings.
  function computePresetRange(presetId, now) {
    if (presetId === 'week') {
      var end = new Date(now);
      var start = new Date(now);
      start.setDate(now.getDate() - 6);
      start.setHours(12, 0, 0, 0);
      end.setHours(12, 0, 0, 0);
      return { startDate: formatIsoDate(start), endDate: formatIsoDate(end) };
    }
    if (presetId === 'month') {
      var end = new Date(now);
      var start = new Date(now.getFullYear(), now.getMonth() - 1, now.getDate());
      if (start.getMonth() !== (now.getMonth() - 1 + 12) % 12) {
        start = new Date(now.getFullYear(), now.getMonth(), 0);
      }
      start.setDate(start.getDate() + 1);
      start.setHours(12, 0, 0, 0);
      end.setHours(12, 0, 0, 0);
      return { startDate: formatIsoDate(start), endDate: formatIsoDate(end) };
    }
    if (presetId === 'quarter') {
      var end = new Date(now);
      var start = new Date(now.getFullYear(), now.getMonth() - 3, now.getDate());
      if (start.getMonth() !== (now.getMonth() - 3 + 12) % 12) {
        start = new Date(now.getFullYear(), now.getMonth() - 2, 0);
      }
      start.setDate(start.getDate() + 1);
      start.setHours(12, 0, 0, 0);
      end.setHours(12, 0, 0, 0);
      return { startDate: formatIsoDate(start), endDate: formatIsoDate(end) };
    }
    if (presetId === 'year') {
      var end = new Date(now);
      var start = new Date(now.getFullYear() - 1, now.getMonth(), now.getDate());
      if (start.getMonth() !== now.getMonth()) {
        start = new Date(now.getFullYear() - 1, now.getMonth() + 1, 0);
      }
      start.setDate(start.getDate() + 1);
      start.setHours(12, 0, 0, 0);
      end.setHours(12, 0, 0, 0);
      return { startDate: formatIsoDate(start), endDate: formatIsoDate(end) };
    }
    if (presetId === 'custom') {
      return { startDate: '', endDate: '' };
    }
    return null;
  }

  // Preset definitions with labels (approved, keep "Last 1 month")
  var PRESET_DEFINITIONS = [
    { id: 'week', label: 'Last 7 days' },
    { id: 'month', label: 'Last 1 month' },
    { id: 'quarter', label: 'Last 3 months' },
    { id: 'year', label: 'Last 12 months' },
    { id: 'custom', label: 'Custom' },
  ];

  function getPresetDefinitions() {
    return PRESET_DEFINITIONS.slice();
  }

  function getPresetLabel(presetId) {
    var p = PRESET_DEFINITIONS.find(function (d) { return d.id === presetId; });
    return p ? p.label : '';
  }

  // Build the period preset <select> options HTML.
  function buildPeriodPresetSelect() {
    var options = PRESET_DEFINITIONS.map(function (p) {
      return '<option value="' + p.id + '">' + p.label + '</option>';
    }).join('');
    return '<select class="reportPeriodPreset" aria-label="Period preset">' + options + '</select>';
  }

  // Apply a preset: compute range from current now (or provided now for tests), return {presetId, startDate, endDate}
  function applyPreset(presetId, now) {
    now = now || getNow();
    var range = computePresetRange(presetId, now);
    if (!range) return null;
    return { presetId: presetId, startDate: range.startDate, endDate: range.endDate };
  }

  // Check if a date range exactly matches a preset (for restore/display).
  // Returns presetId or 'custom'. Does NOT infer — only matches if dates were
  // produced by the current preset math at the provided clock (or current clock).
  // Optional `now` argument for deterministic tests.
  function findPresetForRange(startDate, endDate, now) {
    if (!startDate || !endDate) return 'custom';
    now = now || getNow();
    for (var i = 0; i < PRESET_DEFINITIONS.length; i++) {
      var id = PRESET_DEFINITIONS[i].id;
      if (id === 'custom') continue;
      var range = computePresetRange(id, now);
      if (range && range.startDate === startDate && range.endDate === endDate) {
        return id;
      }
    }
    return 'custom';
  }

  // Public API
  var api = Object.freeze({
    getNow: getNow,
    parseIsoDate: parseIsoDate,
    formatIsoDate: formatIsoDate,
    computePresetRange: computePresetRange,
    getPresetDefinitions: getPresetDefinitions,
    getPresetLabel: getPresetLabel,
    buildPeriodPresetSelect: buildPeriodPresetSelect,
    applyPreset: applyPreset,
    findPresetForRange: findPresetForRange,
  });

  if (typeof globalThis !== 'undefined') globalThis.MME_REPORT_PERIOD = api;
  if (typeof window !== 'undefined') window.MME_REPORT_PERIOD = api;

})();