// @ts-nocheck
// Expanded View Presentation Blocks
// Shared visual vocabulary for Workspace Index, Report Composer, and Report Reader.
// No framework, no event wiring, no mutation ownership — pure HTML string builders.

(function initExpandedViewBlocks(global) {
  'use strict';

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function escapeAttr(str) {
    return escapeHtml(str);
  }

  // ---- Navigator (section jump links) ----
  function buildNavigator(links) {
    var anchors = (links || []).map(function (l) {
      return '<a href="#' + escapeAttr(l.id) + '" class="wsIndexNavLink">' + escapeHtml(l.label) + '</a>';
    }).join('');
    return '<nav class="wsIndexNavigator" aria-label="Sections">' + anchors + '</nav>';
  }

  // ---- Section container (title + summary + content) ----
  function buildSectionContainer(options) {
    var id = options.id ? ' id="' + escapeAttr(options.id) + '"' : '';
    var ariaLabel = options.ariaLabel ? ' aria-label="' + escapeAttr(options.ariaLabel) + '"' : '';
    var className = options.className ? ' ' + escapeAttr(options.className) : '';
    var titleHtml = options.title ? '<h2 class="wsIndexSectionTitle">' + escapeHtml(options.title) + '</h2>' : '';
    var summaryHtml = options.summary ? '<div class="wsIndexSectionSummary">' + escapeHtml(options.summary) + '</div>' : '';
    var contentHtml = options.content || '';
    return '<section class="wsIndexSection' + className + '"' + id + ariaLabel + '>' + titleHtml + summaryHtml + contentHtml + '</section>';
  }

  // ---- First-six disclosure button ----
  function buildDisclosureButton(options) {
    var id = options.id ? ' id="' + escapeAttr(options.id) + '"' : '';
    var controlsId = options.controlsId ? ' aria-controls="' + escapeAttr(options.controlsId) + '"' : '';
    var expanded = options.expanded ? 'true' : 'false';
    var ariaLabel = options.ariaLabel ? ' aria-label="' + escapeAttr(options.ariaLabel) + '"' : '';
    var className = options.className ? ' ' + escapeAttr(options.className) : '';
    var label = escapeHtml(options.label || 'Show more');
    return '<button type="button" class="wsIndexDisclosure' + className + '"' + id + controlsId + ' aria-expanded="' + expanded + '"' + ariaLabel + '>' + label + '</button>';
  }

  // ---- Empty state ----
  function buildEmptyState(options) {
    var className = options.className ? ' ' + escapeAttr(options.className) : '';
    var titleHtml = options.title ? '<div class="wsIndexEmptyTitle">' + escapeHtml(options.title) + '</div>' : '';
    var textHtml = options.text ? '<div class="wsIndexEmptyText">' + escapeHtml(options.text) + '</div>' : '';
    var actionHtml = options.actionHtml || '';
    return '<div class="wsIndexEmptyWorkspace' + className + '">' + titleHtml + textHtml + actionHtml + '</div>';
  }

  // ---- Not-ready state ----
  function buildNotReadyState(options) {
    var className = options.className ? ' ' + escapeAttr(options.className) : '';
    var messageHtml = '<div class="wsIndexNotReadyMessage">' + escapeHtml(options.message || 'Loading…') + '</div>';
    var actionHtml = options.actionHtml || '';
    return '<div class="wsIndexNotReady' + className + '">' + messageHtml + actionHtml + '</div>';
  }

  // ---- Bounded scroll view container ----
  function buildScrollView(contentHtml, options) {
    var className = options.className ? ' ' + escapeAttr(options.className) : '';
    var id = options.id ? ' id="' + escapeAttr(options.id) + '"' : '';
    var stickyHeaderHtml = options.stickyHeaderHtml || '';
    return '<div class="reportComposerView' + className + '"' + id + '>' + stickyHeaderHtml + '<div class="reportComposerBody">' + contentHtml + '</div></div>';
  }

  // ---- Label/value row (shared presentation for period, counts, etc.) ----
  function buildLabelValueRow(label, value, options) {
    var wrapperClass = options?.wrapperClass ? ' ' + escapeAttr(options.wrapperClass) : '';
    var labelClass = options?.labelClass ? ' ' + escapeAttr(options.labelClass) : '';
    var valueClass = options?.valueClass ? ' ' + escapeAttr(options.valueClass) : '';
    return '<div class="reportComposerDomainRow' + wrapperClass + '"><span class="reportComposerDomainLabel' + labelClass + '">' + escapeHtml(label) + '</span><span class="reportComposerDomainValue' + valueClass + '">' + escapeHtml(value) + '</span></div>';
  }

  // ---- Domain header with count and period override badge ----
  function buildDomainHeader(options) {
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

  // ---- Table chrome (wrapper with bounded scroll) ----
  function buildTableChrome(tableHtml, options) {
    var className = options?.className ? ' ' + escapeAttr(options.className) : '';
    var style = options?.maxHeight ? ' style="max-height:' + escapeAttr(options.maxHeight) + ';overflow:auto;"' : '';
    return '<div class="reportComposerTableChrome' + className + '"' + style + '>' + tableHtml + '</div>';
  }

  // ---- Section card for Review pane (domain block with disclosure) ----
  function buildReviewDomainCard(options) {
    var domainLabel = escapeHtml((options.domain || '').charAt(0).toUpperCase() + (options.domain || '').slice(1));
    var count = Number.isFinite(options.count) ? String(options.count) : '0';
    var periodOverride = options.periodOverride || null;
    var periodBadge = periodOverride ? '<span class="reportComposerPeriodBadge">' + escapeHtml(periodOverride.startDate || '—') + ' → ' + escapeHtml(periodOverride.endDate || '—') + '</span>' : '';
    var disclosureId = options.disclosureId || ('disclosure-' + (options.domain || ''));
    var contentId = disclosureId + '-content';
    var expanded = options.initiallyExpanded ? 'true' : 'false';
    var disclosureLabel = expanded ? 'Show less' : 'Show more (' + count + ')';
    var disclosureBtn = '<button type="button" class="wsIndexDisclosure" id="' + escapeAttr(disclosureId) + '" aria-controls="' + escapeAttr(contentId) + '" aria-expanded="' + expanded + '">' + escapeHtml(disclosureLabel) + '</button>';
    var tableWrapper = '<div id="' + escapeAttr(contentId) + '" class="reportComposerDomainContent" ' + (options.initiallyExpanded ? '' : 'hidden') + '>' + (options.tableHtml || '') + '</div>';
    var header = '<div class="reportComposerSectionHeader"><span class="reportComposerSectionTitle">' + domainLabel + '</span>' + periodBadge + disclosureBtn + '</div>';
    return '<div class="reportComposerSectionBlock">' + header + tableWrapper + '</div>';
  }

  const api = Object.freeze({
    escapeHtml,
    escapeAttr,
    buildNavigator,
    buildSectionContainer,
    buildDisclosureButton,
    buildEmptyState,
    buildNotReadyState,
    buildScrollView,
    buildLabelValueRow,
    buildDomainHeader,
    buildTableChrome,
    buildReviewDomainCard,
  });

  global.MME_EXPANDED_VIEW_BLOCKS = api;
})(globalThis);