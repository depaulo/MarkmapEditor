// @ts-nocheck
// Welcome screen (U3): one short card with three start actions, feature tiles
// on first use, then Recent files. Same public API as before.

const WELCOME_STORAGE_KEY = 'markmap:welcomeDismissed';
const WELCOME_VERSION_KEY = 'mme:welcomeVersionSeen';
const WELCOME_SHOW_KEY = 'mme:welcomeShowAtStartup';
const WELCOME_CONTENT_VERSION = '2026-12-tpl';
const WELCOME_RECENT_MAX = 4;

function welcomeShowAtStartup() {
  try {
    return localStorage.getItem(WELCOME_SHOW_KEY) === '1';
  } catch {
    return false;
  }
}

let welcomeBootDecision = null;

function shouldShowWelcome() {
  if (welcomeBootDecision !== null) return welcomeBootDecision;
  welcomeBootDecision = computeShouldShowWelcome();
  return welcomeBootDecision;
}

function computeShouldShowWelcome() {
  try {
    const storedVersion = localStorage.getItem(WELCOME_VERSION_KEY);
    const dismissed = localStorage.getItem(WELCOME_STORAGE_KEY);
    let show;
    let reason;

    if (storedVersion !== WELCOME_CONTENT_VERSION) {
      show = true;
      reason = storedVersion == null ? 'first-run' : 'version-changed';
    } else if (welcomeShowAtStartup()) {
      show = true;
      reason = 'show-at-startup';
    } else if (dismissed === '1') {
      show = false;
      reason = 'explicitly-dismissed';
    } else {
      show = false;
      reason = 'already-seen';
    }

    log?.(
      `Welcome: startup decision show=${show} reason=${reason} contentVersion=${WELCOME_CONTENT_VERSION} seenVersion=${storedVersion ?? 'null'} dismissed=${dismissed ?? 'null'}`
    );
    return show;
  } catch {
    log?.('Welcome: startup decision show=true reason=storage-error');
    return true;
  }
}

function welcomeIcons(root, tries = 0) {
  try {
    const api = globalThis.MME_ICONS;
    if (!api || typeof api.svg !== 'function') {
      // icons.js loads after welcome.js; retry briefly.
      if (tries < 20) setTimeout(() => welcomeIcons(root, tries + 1), 150);
      return;
    }
    root.querySelectorAll('[data-mme-icon]').forEach((el) => {
      if (el.dataset.iconDone) return;
      el.innerHTML = api.svg(el.dataset.mmeIcon);
      el.dataset.iconDone = '1';
    });
    if (typeof api.applyBrand === 'function') api.applyBrand(); // COL1 brand
  } catch {}
}

function welcomeEsc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

async function renderWelcomeRecent() {
  const tiles = document.getElementById('welcomeTiles');
  const box = document.getElementById('welcomeRecent');
  const listEl = document.getElementById('welcomeRecentList');
  if (!box || !listEl) return;

  let list = [];
  try {
    if (typeof loadRecentFiles === 'function') list = (await loadRecentFiles()) || [];
  } catch {
    list = [];
  }
  list = list.filter((x) => x && x.handle).slice(0, WELCOME_RECENT_MAX);

  if (!list.length) {
    box.hidden = true;
    if (tiles) tiles.hidden = false;
    return;
  }

  listEl.innerHTML = list
    .map((item, i) => {
      const name = typeof sanitizeRecentName === 'function' ? sanitizeRecentName(item.name) : item.name;
      return (
        '<button type="button" class="mmeWelRecentItem" data-recent-index="' + i + '">' +
        '<span class="mmeWelRecentIcon" data-mme-icon="file"></span>' +
        '<span class="mmeWelRecentName">' + welcomeEsc(name) + '</span></button>'
      );
    })
    .join('');
  listEl.__items = list;
  welcomeIcons(listEl);
  box.hidden = false;
  if (tiles) tiles.hidden = true;
}

function showWelcomeOverlay() {
  const overlay = document.getElementById('welcomeOverlay');
  if (!overlay) {
    log?.('Welcome: overlay missing');
    return;
  }

  try {
    if (typeof globalThis.hideHelpOverlay === 'function') globalThis.hideHelpOverlay();
  } catch {}

  overlay.hidden = false;
  overlay.removeAttribute('hidden');
  overlay.setAttribute('aria-hidden', 'false');
  overlay.classList.add('open');
  overlay.style.display = '';
  overlay.style.visibility = '';
  overlay.style.opacity = '';
  overlay.style.pointerEvents = '';

  welcomeIcons(overlay);
  const chk = document.getElementById('welcomeShowAtStartup');
  if (chk) chk.checked = welcomeShowAtStartup();
  renderWelcomeRecent();

  try {
    overlay.querySelector('.welcomeBody')?.scrollTo?.(0, 0);
  } catch {}

  try {
    const first = document.getElementById('btnWelcomeOpenWs') || document.getElementById('btnWelcomeContinue');
    first?.focus?.({ preventScroll: true });
  } catch {}

  log?.('Welcome: hub shown');
}

function hideWelcomeOverlay({ remember = true } = {}) {
  welcomeBootDecision = false;
  const overlay = document.getElementById('welcomeOverlay');
  if (overlay) {
    overlay.hidden = true;
    overlay.removeAttribute('aria-hidden');
    overlay.classList.remove('open');
  }

  if (remember) {
    try {
      localStorage.setItem(WELCOME_STORAGE_KEY, '1');
      localStorage.setItem(WELCOME_VERSION_KEY, WELCOME_CONTENT_VERSION);
    } catch {}
  }
  log?.('Welcome: hidden');
}

function wireWelcomeOverlay() {
  const overlay = document.getElementById('welcomeOverlay');
  if (!overlay) {
    log?.('Welcome: wire skipped; overlay missing');
    return;
  }
  if (overlay.__welcomeBound) return;

  const byId = (id) => document.getElementById(id);
  const clickApp = (id) => {
    const b = byId(id);
    if (b) b.click();
    else log?.('Welcome: missing #' + id);
  };

  function closeWelcome(event) {
    event?.preventDefault?.();
    event?.stopPropagation?.();
    hideWelcomeOverlay({ remember: true });
  }

  // Close first, then run the action on the next frame so pickers and
  // confirm dialogs are not hidden behind the overlay.
  function thenRun(fn) {
    return (event) => {
      closeWelcome(event);
      requestAnimationFrame(() => {
        try {
          fn();
        } catch (e) {
          log?.('Welcome: action failed ' + (e?.message || e));
        }
      });
    };
  }

  byId('btnWelcomeClose')?.addEventListener('click', closeWelcome);
  byId('btnWelcomeContinue')?.addEventListener('click', closeWelcome);

  byId('btnWelcomeOpenWs')?.addEventListener('click', thenRun(() => clickApp('btnOpenWorkspace')));
  byId('btnWelcomeOpenFile')?.addEventListener('click', thenRun(() => clickApp('btnOpen')));
  byId('btnWelcomeNew')?.addEventListener(
    'click',
    thenRun(() => {
      // TPL — New note window (Today / Named + template).
      if (globalThis.MME_NEWNOTE?.open) globalThis.MME_NEWNOTE.open();
      else if (typeof newDocument === 'function') newDocument();
      else clickApp('btnNew');
    })
  );
  byId('btnWelcomeGuide')?.addEventListener('click', thenRun(() => globalThis.MME_NEWNOTE?.openGuide?.()));
  byId('btnWelcomePlayground')?.addEventListener('click', thenRun(() => globalThis.MME_NEWNOTE?.openPlayground?.()));

  byId('btnWelcomeHelp')?.addEventListener(
    'click',
    thenRun(() => {
      if (typeof globalThis.openHelpTopic === 'function') globalThis.openHelpTopic('mode-journal', { origin: 'welcome', fromWelcome: true });
      else globalThis.showHelpForContext?.('journal', { origin: 'welcome' });
    })
  );
  byId('btnWelcomeWhatsNew')?.addEventListener(
    'click',
    thenRun(() => globalThis.showReleaseNotes?.())
  );

  byId('welcomeShowAtStartup')?.addEventListener('change', (event) => {
    try {
      localStorage.setItem(WELCOME_SHOW_KEY, event.target.checked ? '1' : '0');
    } catch {}
    log?.('Welcome: show at startup=' + event.target.checked);
  });

  byId('welcomeRecentList')?.addEventListener('click', async (event) => {
    const btn = event.target.closest('[data-recent-index]');
    if (!btn) return;
    const listEl = byId('welcomeRecentList');
    const item = listEl?.__items?.[Number(btn.dataset.recentIndex)];
    if (!item) return;
    closeWelcome(event);
    try {
      await openFromRecent(item);
    } catch (err) {
      const msg = err?.message || String(err);
      globalThis.showToast?.(`Open error: ${msg}`, 'error', 3500);
      log?.(`Welcome: openFromRecent failed: ${msg}`);
    }
  });

  overlay.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closeWelcome(event);
  });

  overlay.__welcomeBound = true;
  log?.('Welcome: wired');
}

function maybeShowWelcomeOverlay() {
  wireWelcomeOverlay();
  const firstRun = (() => { try { return localStorage.getItem(WELCOME_VERSION_KEY) == null; } catch { return false; } })();
  if (shouldShowWelcome()) showWelcomeOverlay();
  // TPL — the very first start opens the Playground behind Welcome (unsaved,
  // nothing written). Test fixtures keep their own document.
  if (firstRun && !/[?&]mme-fixture=/.test(location.search)) {
    let tries = 0;
    const tryOpen = () => {
      try {
        if (globalThis.WORKSPACE_STATE?.rootHandle || globalThis.__mmePlaygroundShown) return;
        if (!globalThis.MME_NEWNOTE?.openPlayground || !globalThis.MME_START) {
          if (++tries < 40) setTimeout(tryOpen, 250);
          return;
        }
        globalThis.__mmePlaygroundShown = true;
        globalThis.MME_NEWNOTE.openPlayground({ quiet: true });
      } catch {}
    };
    setTimeout(tryOpen, 400);
  }
}

(function () {
  try {
    const api = {
      shouldShowWelcome,
      showWelcomeOverlay,
      hideWelcomeOverlay,
      wireWelcomeOverlay,
      maybeShowWelcomeOverlay,
      resetWelcomeScreen() {
        try {
          localStorage.removeItem(WELCOME_STORAGE_KEY);
          localStorage.removeItem(WELCOME_VERSION_KEY);
        } catch {}
        showWelcomeOverlay?.();
      },
    };
    Object.assign(window, api);
    Object.assign(globalThis, api);
  } catch {}
})();
