// @ts-nocheck
// Markdown → HTML rendering helpers, logging, sidebar width, Markdown/task parsing
// H3 — moved verbatim from js/main.js (function declarations only; no top-level code).
// Loaded by js/app/script-loader.js right before js/main.js; all names stay global.

function escapeHtml(str) {
    return globalThis.MME_ESC.html(str);
  }

function normalizeShikiLang(lang) {
  const l = String(lang || '')
    .trim()
    .split(/\s+/)[0]
    .toLowerCase();

  const aliases = {
    js: 'javascript',
    jsx: 'jsx',
    ts: 'typescript',
    tsx: 'tsx',
    py: 'python',
    sh: 'bash',
    shell: 'bash',
    zsh: 'bash',
    yml: 'yaml',
    md: 'markdown',
  };

  return aliases[l] || l || 'text';
}

async function initShiki() {
  if (!__shikiHighlighterPromise) {
    __shikiHighlighterPromise = import(new URL('vendor/cdn.jsdelivr.net/npm/shiki@4.0.2/_esm.js', document.baseURI).href).then(
      ({ createHighlighter }) => {
        return createHighlighter({
          themes: ['github-light', 'github-dark'],
          langs: [
            'text',
            'javascript',
            'jsx',
            'typescript',
            'tsx',
            'python',
            'bash',
            'json',
            'markdown',
            'html',
            'css',
            'yaml',
            'xml',
          ],
        });
      }
    );
  }

  return __shikiHighlighterPromise;
}

// ---- Render source cleaner (ACT B correction) ----
// Removes recognized mme-task metadata comments from the rendering copy only.
// Physical Markdown source is never modified.
// Preserves unrelated HTML comments and code blocks.
function stripMmeTaskMetadataForRender(mdText) {
  const text = String(mdText || '');
  const lines = text.split('\n');
  const out = [];
  let inFence = false;

  for (const line of lines) {
    if (/^\s*(```|~~~)/.test(line)) {
      inFence = !inFence;
      out.push(line);
      continue;
    }

    if (inFence) {
      out.push(line);
      continue;
    }

    out.push(line.replace(/<!--\s*mme-task:[\s\S]*?-->/gi, ''));
  }

  return out.join('\n');
}

// Removes the leading YAML frontmatter block from a DERIVED HTML Preview
// render copy only. The renderer otherwise interprets the opening `---`
// delimiter as a horizontal rule and the closing delimiter as Setext heading
// syntax, showing frontmatter as visible document content.
//
// Contract: render-copy-only; never mutates editor state or physical source;
// no YAML parsing or serialization; preserves line count so downstream line
// mapping stays stable; returns the input unchanged when no complete leading
// frontmatter block exists (no opening delimiter, opening delimiter not at the
// start, or unclosed block). Ordinary horizontal rules elsewhere are untouched.
function stripLeadingFrontmatterForRender(markdown) {
  const text = String(markdown ?? '');

  // Opening delimiter must be the first logical line of the document.
  const lines = text.split('\n');
  const firstLine = lines[0] ?? '';

  if (firstLine.replace(/\r$/, '').trim() !== '---') {
    return text;
  }

  // Locate the corresponding closing delimiter line.
  let closingIndex = -1;

  for (let i = 1; i < lines.length; i += 1) {
    if (lines[i].replace(/\r$/, '').trim() === '---') {
      closingIndex = i;
      break;
    }
  }

  if (closingIndex === -1) {
    return text;
  }

  // Blank out the leading block (delimiters included) in the derived copy,
  // preserving the original line count and each line's CR style.
  const renderLines = lines.slice();

  for (let i = 0; i <= closingIndex; i += 1) {
    renderLines[i] = lines[i].endsWith('\r') ? '\r' : '';
  }

  return renderLines.join('\n');
}

// Expands [[Wiki Link]] tokens inside one leaf text run for HTML Preview.
// Extracted verbatim from the former inline text renderer body so the leaf path
// stays a small testable helper. Syntax, span class, data attribute, title
// attribute and entity escaping are unchanged.
//
// ACT 3B: the link GRAMMAR is no longer local. It comes from the single shared
// owner MME_WIKI_LINK_GRAMMAR, which script-loader appends before main.js
// precisely so this call site can reach it. No fallback regex is kept: a second
// grammar is what ACT 3B exists to remove.
function wikiExpand(str) {
  const value = String(str ?? '');
  const grammar = globalThis.MME_WIKI_LINK_GRAMMAR;

  // Explicit not-ready rather than a silent empty render: if the grammar owner
  // is ever missing, the text is returned unchanged instead of pretending there
  // are no links.
  if (!grammar || typeof grammar.extractWikiLinks !== 'function') return value;

  const links = grammar.extractWikiLinks(value);
  if (!links.length) return escapeHtml(value) || value;

  let result = '';
  let lastIndex = 0;

  for (const link of links) {
    if (link.start > lastIndex) {
      result += escapeHtml(value.slice(lastIndex, link.start));
    }
    const escapedTarget = escapeHtml(link.target);
    const displayLabel = escapeHtml(link.alias || link.target);
    result += `<span class="wikiLink" data-wiki-target="${escapedTarget}" title="Wiki link: ${escapedTarget}">${displayLabel}</span>`;
    lastIndex = link.end;
  }

  if (lastIndex < value.length) {
    result += escapeHtml(value.slice(lastIndex));
  }

  return result || value;
}

// opts.staticTheme === true -> one fixed theme (used by Export HTML: the file has no
// theme switch). Otherwise code blocks carry BOTH themes as CSS variables, so a
// light/dark change repaints them at once without re-rendering the document.
async function renderHtmlWithShiki(mdText, opts) {
  const highlighter = await initShiki();

  const isDark = document.documentElement.classList.contains('dark');
  const theme = isDark ? 'github-dark' : 'github-light';
  const dualTheme = !(opts && opts.staticTheme === true);

  const renderer = new marked.Renderer();

  marked.setOptions({
    gfm: true,
    breaks: false,
  });

  renderer.heading = function (token) {
    const text = typeof token === 'object' ? token.text : String(token || '');
    const depth = typeof token === 'object' ? token.depth : 2;
    const id = slugifyHeading(text);

    return `<h${depth} id="${id}">
		${text}
		<a class="renderedHeadingAnchor" href="#${id}" aria-label="Link to this section" title="Link to this section">🔗</a>
	  </h${depth}>`;
  };

  renderer.code = function (codeOrToken, infostring) {
    let code;
    let lang;

    // Supports both older and newer marked renderer signatures
    if (codeOrToken && typeof codeOrToken === 'object') {
      code = codeOrToken.text ?? codeOrToken.raw ?? '';
      lang = codeOrToken.lang ?? '';
    } else {
      code = codeOrToken ?? '';
      lang = infostring ?? '';
    }

    const normalizedLang = normalizeShikiLang(lang);

    try {
      const html = highlighter.codeToHtml(
        String(code),
        dualTheme
          ? {
              lang: normalizedLang,
              themes: { light: 'github-light', dark: 'github-dark' },
              defaultColor: false,
            }
          : { lang: normalizedLang, theme }
      );

      return `
<div class="code-block">
  <button class="copy-btn" type="button">Copy</button>
  ${html}
</div>
`;
    } catch (e) {
      return `
<div class="code-block">
  <button class="copy-btn" type="button">Copy</button>
  <pre><code>${escapeHtml(code)}</code></pre>
</div>
`;
    }
  };

  // R-LINK1: Transform wiki links in HTML Preview.
  // marked 15.0.12's own Renderer.text contract is reproduced here so inline
  // Markdown inside list items is not lost:
  //   tokens  -> delegate to the parser. TIGHT and LOOSE list items wrap their
  //              inline content in a text token that CARRIES child tokens;
  //              reading token.text alone emitted `**Bold**` literally and
  //              double escaped loose task checkboxes.
  //   escaped -> markup the default listitem renderer already made safe (task
  //              checkbox) must pass through verbatim.
  //   else    -> escape the leaf run and expand [[wiki links]] (wikiExpand).
  // renderer.listitem is intentionally NOT overridden: no full list item is
  // parsed twice and no Markdown regex rewriting is introduced.
  renderer.text = function (token) {
    const anyToken = typeof token === 'object' && token !== null ? token : null;

    if (anyToken) {
      if (anyToken.tokens && this.parser && typeof this.parser.parseInline === 'function') {
        return this.parser.parseInline(anyToken.tokens);
      }
      if (anyToken.escaped) return String(anyToken.text ?? '');
      return wikiExpand(String(anyToken.text ?? ''));
    }

    // Legacy string-argument renderer signature.
    return wikiExpand(String(token ?? ''));
  };

  // Derived HTML render copy: hide leading frontmatter and mme-task metadata
  // from visible output. md.value / CodeMirror / physical source untouched.
  const htmlRenderSource = stripMmeTaskMetadataForRender(
    stripLeadingFrontmatterForRender(mdText)
  );
  return marked.parse(htmlRenderSource, { renderer });
}

function slugifyHeading(text) {
  return String(text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-');
}

function log(msg) {
  const line = `[${new Date().toLocaleTimeString()}] ${msg}`;
  logBox.textContent += line + '\n';
  logBox.scrollTop = logBox.scrollHeight;
  try {
    console.debug(line);
  } catch {}
}

function pwaDebugLog(msg, data = null) {
  try {
    if (typeof PWA_DEBUG_LOGS !== 'undefined' && !PWA_DEBUG_LOGS) return;

    let line = `[PWA] ${msg}`;

    if (data !== null && data !== undefined) {
      try {
        line += ' ' + JSON.stringify(data, null, 2);
      } catch {
        line += ' ' + String(data);
      }
    }

    log(line);
  } catch (e) {
    try {
      console.warn('[PWA debug log failed]', e);
    } catch {}
  }
}

function clampWorkspaceSidebarWidth(value) {
  const n = Number(value);

  if (!Number.isFinite(n)) {
    return WORKSPACE_SIDEBAR_WIDTH_DEFAULT;
  }

  return Math.max(
    WORKSPACE_SIDEBAR_WIDTH_MIN,
    Math.min(WORKSPACE_SIDEBAR_WIDTH_MAX, Math.round(n))
  );
}

function getStoredWorkspaceSidebarWidth() {
  try {
    const raw = localStorage.getItem(WORKSPACE_SIDEBAR_WIDTH_STORAGE_KEY);
    return clampWorkspaceSidebarWidth(raw || WORKSPACE_SIDEBAR_WIDTH_DEFAULT);
  } catch {
    return WORKSPACE_SIDEBAR_WIDTH_DEFAULT;
  }
}

function storeWorkspaceSidebarWidth(width) {
  try {
    localStorage.setItem(
      WORKSPACE_SIDEBAR_WIDTH_STORAGE_KEY,
      String(clampWorkspaceSidebarWidth(width))
    );
  } catch {
    // Ignore storage errors.
  }
}

function applyWorkspaceSidebarWidth(width, options = {}) {
  const sidebar = document.getElementById('workspaceSidebar');

  if (!sidebar) {
    log?.('Workspace: sidebar width apply failed; sidebar missing');
    return;
  }

  const safeWidth = clampWorkspaceSidebarWidth(width);

  document.documentElement.style.setProperty('--workspace-sidebar-width', `${safeWidth}px`);

  sidebar.style.flexBasis = `${safeWidth}px`;
  sidebar.style.width = `${safeWidth}px`;

  /*
    Important:
    Do not set minWidth/maxWidth inline to the same value.
    Let CSS min/max remain 220/420.
    Collapsed CSS uses !important overrides.
  */

  if (options.log) {
    log?.(`Workspace: sidebar width applied ${safeWidth}px`);
  }
}

function restoreWorkspaceSidebarWidth() {
  const width = getStoredWorkspaceSidebarWidth();
  applyWorkspaceSidebarWidth(width);
  log?.(`Workspace: sidebar width restored ${width}px`);
}

function normalizeParserText(value) {
  return String(value || '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n');
}

function stripMarkdownHeadingPrefix(line) {
  return String(line || '')
    .replace(/^#{1,6}\s+/, '')
    .trim();
}

function countWords(text) {
  const words = String(text || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  return words.length;
}

function inferDateFromWorkspacePath(path, text = '') {
  const p = String(path || '');

  const pathDate = p.match(/(\d{4}-\d{2}-\d{2})/);
  if (pathDate) return pathDate[1];

  const textDate = String(text || '').match(/\b(\d{4}-\d{2}-\d{2})\b/);
  if (textDate) return textDate[1];

  return '';
}

function normalizeTagValue(value) {
  return String(value || '')
    .trim()
    .replace(/^#/, '')
    .replace(/[\,\.;:]+$/, '')
    .toLowerCase();
}

function parseMarkdownHeadings(text) {
  const lines = normalizeParserText(text).split('\n');
  const headings = [];

  lines.forEach((line, index) => {
    const match = line.match(/^(#{1,6})\s+(.+?)\s*$/);

    if (!match) return;

    headings.push({
      level: match[1].length,
      text: stripMarkdownHeadingPrefix(line),
      line: index + 1,
    });
  });

  return headings;
}

// ACT 1C title contract: a heading inside a fenced code block is code, not a
// title candidate. Only the title extractor is fence-aware; the existing
// parseMarkdownHeadings contract (headings list, line numbers) is unchanged.
function removeFencedCodeBlocks(text) {
  const lines = normalizeParserText(text).split('\n');
  const kept = [];
  let openFence = null;

  for (const line of lines) {
    const fence = line.match(/^\s{0,3}(`{3,}|~{3,})/);

    if (openFence) {
      if (fence && fence[1][0] === openFence[0] && fence[1].length >= openFence.length) {
        openFence = null;
      }

      continue;
    }

    if (fence) {
      openFence = fence[1];
      continue;
    }

    kept.push(line);
  }

  return kept.join('\n');
}

function getMarkdownTitle(text, fallback = '') {
  const headings = parseMarkdownHeadings(removeFencedCodeBlocks(text));
  const h1 = headings.find((h) => h.level === 1);

  if (h1?.text) return h1.text;

  return fallback;
}

// parseSimpleYamlFrontmatter moved to js/workspace/workspace-parser.js
// (exposed as window.WORKSPACE_PARSER.parseSimpleYamlFrontmatter)
// normalizeWorkspaceTagName moved to js/workspace/workspace-parser.js
// isReservedWorkspaceTag moved to js/workspace/workspace-parser.js
function stripYamlFrontmatterForTags(text) {
  return String(text || '').replace(/^---\s*[\s\S]*?\s*---\s*/, '');
}

// normalizeFrontmatterTags moved to js/workspace/workspace-parser.js
// parseMarkdownTags moved to js/workspace/workspace-parser.js
// ---- Task metadata parser (ACT B) ----

function normalizeMetadataKey(key) {
  return String(key || '')
    .trim()
    .toLowerCase()
    .replace(/[-\s]+/g, '_');
}

function parseMmeTaskMetadata(rawLine) {
  const line = String(rawLine || '');
  const commentMatch = line.match(/<!--\s*mme-task:\s*([\s\S]*?)\s*-->/i);
  if (!commentMatch) return null;

  const inner = String(commentMatch[1] || '').trim();
  if (!inner) return { metadata: {} };

  const parts = inner
    .split(';')
    .map((p) => p.trim())
    .filter(Boolean);
  const metadata = {};

  for (const part of parts) {
    const kv = part.match(/^([^=]+?)\s*=\s*(.*)$/);
    if (!kv) continue;
    const key = normalizeMetadataKey(kv[1]);
    const value = String(kv[2] || '').trim();
    if (!key) continue;
    metadata[key] = value;
  }

  if (Object.keys(metadata).length === 0) return { metadata: {} };
  return { metadata };
}

function cleanTaskText(rawMatch3) {
  const text = String(rawMatch3 || '').trim();
  const cleaned = text.replace(/<!--\s*mme-task:[\s\S]*?-->/gi, '').trim();
  return cleaned;
}

function parseMarkdownTasks(text) {
  const lines = normalizeParserText(text).split('\n');
  const tasks = [];
  const lifecycle = globalThis.MME_TASK_LIFECYCLE;
  const isValidDate =
    lifecycle && typeof lifecycle.isValidIsoDate === 'function'
      ? lifecycle.isValidIsoDate
      : null;

  lines.forEach((line, index) => {
    const match = line.match(/^(\s*)[-*+]\s+\[([ xX])\]\s+(.*)$/);

    if (!match) return;

    const rawLine = line;
    const rawContent = match[3] || '';
    const cleanText = cleanTaskText(rawContent);
    const metaResult = parseMmeTaskMetadata(rawLine);

    const task = {
      line: index + 1,
      done: String(match[2] || '').toLowerCase() === 'x',
      text: cleanText,
      raw: rawLine,
      metadata: metaResult?.metadata || {},
      completedDate: null,
      priority: null,
      owner: null,
      dueDate: null,
    };

        const meta = task.metadata;

    // Priority is owned by the pure shared normalizer: MME_TASK_LIFECYCLE.
    // normalizeTask() (merged below) resolves canonical priority from the
    // visible Task text tokens first, then valid `mme-task: priority=`
    // metadata as fallback, else null. Raw metadata (including unknown or
    // invalid priority values) survives unchanged in task.metadata. No
    // additional priority parsing or promotion happens here.
    if (meta.owner) {
      task.owner = String(meta.owner).trim() || null;
    }
    if (meta.due && isValidDate) {
      const dueVal = String(meta.due).trim();
      if (isValidDate(dueVal)) {
        task.dueDate = dueVal;
      }
    }

    // T1B lifecycle enrichment: adopt the pure lifecycle owner. normalizeTask
    // adds status/effectiveStatus/openedDate/startedDate/closedDate (where
    // closedDate === validated completedDate) while preserving every existing
    // source field. Checkbox-authoritative normalization applies. Parsing never
    // writes metadata; invalid raw dates survive in task.metadata and normalize
    // to null on the derived date fields. Falls back to legacy validation only
    // if the lifecycle owner is unexpectedly absent.
    if (lifecycle && typeof lifecycle.normalizeTask === 'function') {
      Object.assign(task, lifecycle.normalizeTask(task));
    } else if (task.done && meta.completed && isValidDate) {
      const val = String(meta.completed || '').trim();
      if (isValidDate(val)) {
        task.completedDate = val;
      }
    }

    tasks.push(task);
  });

  return tasks;
}

function normalizeConceptName(value) {
  return String(value || '')
    .trim()
    .replace(/^\.?\//, '')
    .replace(/^concepts\//i, '')
    .replace(/\.md$/i, '')
    .replace(/\|.*$/, '')
    .trim();
}

function parseConceptLinks(text) {
  const source = normalizeParserText(text);
  const links = new Set();

  // ACT 3B — the ONE shared grammar owner. The former local regex here used a
  // negated class that allowed ']' and newlines, so it also matched MULTI-LINE
  // links and NESTED-LOOKING brackets; the other six extraction sites excluded
  // them. The canonical behavior wins, so a link never spans a line break and a
  // target may not contain brackets. The legacy bare `concepts/Path.md` form is
  // retained below ONLY as a read-time alias for stale link spellings — it is
  // never rewritten and it adds no second Wiki Link grammar.
  const grammar = globalThis.MME_WIKI_LINK_GRAMMAR;

  if (grammar && typeof grammar.extractWikiLinks === 'function') {
    for (const link of grammar.extractWikiLinks(source)) {
      const name = normalizeConceptName(link.target);
      if (name) links.add(name);
    }
  }

  const pathRe = /(?:^|\s)(?:\.\/)?concepts\/([^\s)\]]+?\.md)\b/g;

  let match;
  while ((match = pathRe.exec(source))) {
    const name = normalizeConceptName(match[1]);
    if (name) links.add(name);
  }

  return Array.from(links).sort();
}

function parseVisibleHeaderFields(text) {
  const fields = {};
  const lines = normalizeParserText(text).split('\n').slice(0, 30);

  for (const line of lines) {
    const match = line.match(/^([A-Za-z][A-Za-z0-9 _-]{1,30})\s*:\s*(.*)$/);

    if (!match) continue;

    const key = String(match[1] || '')
      .trim()
      .toLowerCase()
      .replace(/\s+/g, '_');

    const value = String(match[2] || '').trim();

    fields[key] = value;
  }

  return fields;
}

// UI-B2 — the ONE place where rendered HTML is put into a document surface (Read view or
// HTML Preview): markup, source-line stamps, chips and Project cards. Both surfaces use it,
// so what one shows the other shows too.
function mmeApplyRendered(surface, html, markdown) {
  surface.innerHTML = html;
  mmeDecorateRendered(surface, markdown);
  return surface;
}

// UI-A2 — display-only decorations on rendered documents (Read view and HTML Preview).
// Adds header chips (type, date) and turns a "Project: Name [value CUR] [27Q3]" line
// into a small card. The Markdown, the renderer and every export stay untouched:
// decoration nodes carry data-mme-deco, the original text is kept inside
// [data-mme-orig], and mmeStripReadDecorations() restores the plain markup for copying.
function mmeFormatReadDate(value) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || ''));
  if (!m) return String(value || '');
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  if (d.getMonth() !== Number(m[2]) - 1) return String(value);
  try {
    return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  } catch {
    return String(value);
  }
}

function mmeParseReadProject(text) {
  const m = /^\s*Project:\s*(.*\S)\s*$/i.exec(String(text || ''));
  if (!m) return null;
  const rest = m[1];
  const name = rest.replace(/\s*\[[^\]]*\]/g, '').trim();
  if (!name) return null;
  let value = '';
  let currency = '';
  let quarter = '';
  for (const t of Array.from(rest.matchAll(/\[([^\]]*)\]/g), (x) => x[1].trim())) {
    let v;
    if ((v = /^(\d[\d.,]*)\s*([A-Za-z]{3})$/.exec(t))) {
      const n = Number(v[1].replace(/,/g, ''));
      value = Number.isFinite(n) && /^\d+(\.\d+)?$/.test(v[1].replace(/,/g, '')) ? n.toLocaleString('en-US') : v[1];
      currency = v[2].toUpperCase();
    } else if ((v = /^(\d{2}|\d{4})\s*-?\s*Q([1-4])$/i.exec(t))) {
      quarter = v[1] + 'Q' + v[2];
    }
  }
  if (!value && !quarter) return null; // plain/legacy line: leave it as written
  return { name, value, currency, quarter };
}

function mmeDecorateRendered(container, markdown) {
  try {
    if (!(container instanceof HTMLElement)) return;
    container.querySelectorAll('[data-mme-deco]').forEach((n) => n.remove());
    const source = String(markdown || '');
    mmeStampSourceLines(container, source); // UI-A4: before chips/cards, so only real blocks are matched
    const fm = /^\uFEFF?---[ \t]*\r?\n([\s\S]*?)\r?\n(?:---|\.\.\.)[ \t]*(?:\r?\n|$)/.exec(source);
    const head = fm ? fm[1] : '';
    const type = /^type:[ \t]*([A-Za-z][\w-]*)[ \t]*$/m.exec(head)?.[1];
    const date = /^date:[ \t]*(\d{4}-\d{2}-\d{2})[ \t]*$/m.exec(head)?.[1];
    if (type || date) {
      const row = document.createElement('div');
      row.className = 'mmeReadMeta';
      row.setAttribute('data-mme-deco', 'meta');
      for (const value of [type, date ? mmeFormatReadDate(date) : '']) {
        if (!value) continue;
        const chip = document.createElement('span');
        chip.textContent = value;
        row.appendChild(chip);
      }
      container.insertBefore(row, container.firstChild);
    }
    const ws = typeof WORKSPACE_STATE !== 'undefined' ? WORKSPACE_STATE : null;
    for (const el of Array.from(container.querySelectorAll('p, li'))) {
      if (el.children.length) continue; // links, emphasis, nested lists: leave as rendered
      const p = mmeParseReadProject(el.textContent);
      if (!p) continue;
      const orig = document.createElement('span');
      orig.className = 'mmeReadOrig';
      orig.setAttribute('data-mme-orig', '');
      while (el.firstChild) orig.appendChild(el.firstChild);
      const card = document.createElement('span');
      card.className = 'mmeReadProject';
      card.setAttribute('data-mme-deco', 'project');
      const name = document.createElement('strong');
      name.textContent = p.name;
      card.appendChild(name);
      for (const part of [[p.value, p.currency].filter(Boolean).join(' '), p.quarter]) {
        if (!part) continue;
        const span = document.createElement('span');
        span.textContent = part;
        card.appendChild(span);
      }
      if (ws && ws.rootHandle && ws.activeFile && ws.activeFile.path && globalThis.MME_SB_OPEN_SCOPED) {
        const open = document.createElement('button');
        open.type = 'button';
        open.textContent = 'View in Projects \u2197';
        open.title = 'Open Projects for this note';
        open.addEventListener('click', () => globalThis.MME_SB_OPEN_SCOPED?.('projects'));
        card.appendChild(open);
      }
      el.append(orig, card);
    }
  } catch (e) {
    try { log(`Read decorations skipped: ${e?.message || e}`); } catch {}
  }
}

function mmeStripReadDecorations(container) {
  const clone = container.cloneNode(true);
  clone.querySelectorAll('[data-mme-deco]').forEach((n) => n.remove());
  clone.querySelectorAll('[data-src-line]').forEach((n) => { n.removeAttribute('data-src-line'); n.removeAttribute('data-src-lines'); }); // UI-A4 stamps
  clone.querySelectorAll('[data-mme-orig]').forEach((n) => n.replaceWith(...n.childNodes));
  return clone;
}

// UI-A4 — source-line stamping. The Markdown lexer already knows where every top-level block
// starts; matching those blocks to the rendered children (same order) gives each rendered
// element a data-src-line (0-based, same as the editor). Scroll sync then maps positions by
// SOURCE LINE instead of by scroll proportion. All-or-nothing: if the rendered blocks do not
// line up with the tokens (raw HTML blocks, unusual markup) nothing is stamped except the
// headings, and the sync falls back to heading anchors, then to proportion.
function mmeCountNewlines(text) {
  let n = 0;
  for (let i = 0; i < text.length; i += 1) if (text.charCodeAt(i) === 10) n += 1;
  return n;
}

function mmeStampSourceLines(container, markdown) {
  try {
    if (!(container instanceof HTMLElement)) return 'none';
    container.querySelectorAll('[data-src-line]').forEach((el) => {
      el.removeAttribute('data-src-line');
      el.removeAttribute('data-src-lines');
    });
    if (typeof marked === 'undefined' || typeof marked.lexer !== 'function') return 'none';

    const source = stripMmeTaskMetadataForRender(stripLeadingFrontmatterForRender(markdown));
    const tokens = marked.lexer(source.replace(/\r\n?/g, '\n'));
    const blocks = [];
    let ok = true;
    let line = 0;
    for (const token of tokens) {
      const raw = String(token.raw || '');
      const span = mmeCountNewlines(raw);
      const type = token.type;
      if (type === 'space' || type === 'def') {
        // no element
      } else if (type === 'html') {
        // Only a comment-only HTML block (e.g. <!-- mme-project: ... -->) renders no element.
        if (!/^\s*(<!--[\s\S]*?-->\s*)+$/.test(raw)) ok = false;
      } else if (['heading', 'paragraph', 'list', 'code', 'table', 'blockquote', 'hr'].includes(type)) {
        blocks.push({ token, line, span: Math.max(1, span) });
      } else {
        ok = false; // unknown block type: do not guess
      }
      line += span;
    }

    const kids = Array.from(container.children).filter((el) => !el.hasAttribute('data-mme-deco'));
    const want = {
      heading: /^H[1-6]$/,
      paragraph: /^P$/,
      list: /^(UL|OL)$/,
      code: /^(DIV|PRE)$/,
      table: /^TABLE$/,
      blockquote: /^BLOCKQUOTE$/,
      hr: /^HR$/,
    };
    if (ok && kids.length === blocks.length && blocks.every((b, i) => want[b.token.type].test(kids[i].tagName))) {
      blocks.forEach((b, i) => {
        const el = kids[i];
        el.setAttribute('data-src-line', String(b.line));
        el.setAttribute('data-src-lines', String(b.span));
        if (b.token.type === 'list' && Array.isArray(b.token.items)) {
          const lis = Array.from(el.children).filter((c) => c.tagName === 'LI');
          if (lis.length === b.token.items.length) {
            let at = b.line;
            b.token.items.forEach((item, k) => {
              const n = Math.max(1, mmeCountNewlines(String(item.raw || '')));
              lis[k].setAttribute('data-src-line', String(at));
              lis[k].setAttribute('data-src-lines', String(n));
              at += mmeCountNewlines(String(item.raw || ''));
            });
          }
        }
      });
      container.setAttribute('data-src-map', 'blocks');
      container.setAttribute('data-src-total', String(line));
      globalThis.MME_DOC_SYNC?.invalidate?.(container);
      return 'blocks';
    }

    // Fallback: headings only (they are the same elements, in the same order, as the
    // "# Title" lines outside code fences).
    const heads = [];
    let inFence = false;
    source.split('\n').forEach((text, i) => {
      if (/^\s*(```|~~~)/.test(text)) inFence = !inFence;
      else if (!inFence && /^#{1,6}\s+\S/.test(text)) heads.push(i);
    });
    const hEls = Array.from(container.querySelectorAll(':scope > h1, :scope > h2, :scope > h3, :scope > h4, :scope > h5, :scope > h6'));
    if (heads.length && heads.length === hEls.length) {
      hEls.forEach((el, i) => {
        el.setAttribute('data-src-line', String(heads[i]));
        el.setAttribute('data-src-lines', '1');
      });
      container.setAttribute('data-src-map', 'headings');
      container.setAttribute('data-src-total', String(source.split('\n').length));
      globalThis.MME_DOC_SYNC?.invalidate?.(container);
      return 'headings';
    }
    container.setAttribute('data-src-map', 'none');
    globalThis.MME_DOC_SYNC?.invalidate?.(container);
    return 'none';
  } catch (e) {
    try { container.setAttribute('data-src-map', 'none'); } catch {}
    return 'none';
  }
}
