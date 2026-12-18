// @ts-check
// App context foundation:
//   1. MarkMapEditor
//   2. MarkMapJournal
//   3. MarkMapSlides

export const APP_CONTEXT_STORAGE_KEY = 'markmap:appContext';

// Enabled app contexts — only 'journal' is available to users.
// Other modes (editor, slides) remain in APP_CONTEXTS for internal fallbacks
// but are never exposed via the selector or storage.
export const ENABLED_APP_CONTEXT_IDS = ['journal'];

export function normalizeEnabledAppContextId(id) {
  return ENABLED_APP_CONTEXT_IDS.includes(id) ? id : 'journal';
}

function getTodayDateStringForStarter() {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function buildSlidesStarterMarkdown() {
  const date = getTodayDateStringForStarter();
  return `---
title: "First Pandoc Deck"
author: "Markmap Editor"
date: "${date}"

---

# Title Slide

<!-- Target PPT layout: Title Slide -->
<!-- Source layout: title -->

- First slide generated from Markdown.
- Use this as a quick export test.
- Edit the title, author, and date in the frontmatter.

---

# Agenda

<!-- Target PPT layout: Title and Content -->
<!-- Source layout: content -->

- Context
- Key points
- Decisions
- Next steps

---

# Key Message

<!-- Target PPT layout: Title and Content -->
<!-- Source layout: content -->

- Use bullets for slide content.
- Bullets also render clearly in Markmap.
- Layout comments guide the slide export workflow.

---

# Example Data Slide

<!-- Target PPT layout: Title and Content -->
<!-- Source layout: content -->

- Metric one increased.
- Metric two needs attention.
- Main takeaway should be short and clear.

---

# Next Steps

<!-- Target PPT layout: Title and Content -->
<!-- Source layout: content -->

- Edit this starter deck.
- Export Slides Markdown.
- Process with the Pandoc pipeline.
- Review the generated presentation.
`;
}

export const APP_CONTEXTS = {
  editor: {
    id: 'editor',
    label: 'MarkMap Editor',
    shortLabel: 'Editor',
    templateLabel: 'Templates',
    defaultFileName: 'mindmap.md',
    showWorkspace: false,
    showJournalControls: false,
    showPandocTools: false,
    defaultMarkdown: `# Markmap Editor

## What this mode is for
- Create quick Markdown mindmaps.
- Edit Markdown on the left.
- Explore the interactive Markmap on the right.
- Use this mode for scratch maps, notes, outlines, and structured thinking.

## Basic Markdown
- Use headings for major branches.
- Use bullets for child ideas.
- Indent bullets to create hierarchy.
- Click nodes in the map to navigate.

## Useful Actions
- Open and Save Markdown files.
- Export SVG.
- Export HTML Preview.
- Use templates to start faster.
- Hide the editor when you want more map space.

## Try This
- Add a new heading.
- Add nested bullets.
- Toggle the HTML Preview.
- Export the map as SVG or HTML.
`,
  },

  journal: {
    id: 'journal',
    label: 'MarkMap Journal',
    shortLabel: 'Journal',
    templateLabel: 'MMJ Templates',
    defaultFileName: 'untitled.md',
    showWorkspace: true,
    showJournalControls: true,
    showPandocTools: false,
    defaultMarkdown: `# Untitled

Write here. Every heading becomes a branch of the map.

## Try it
- [ ] Tick this task when it's done
- [ ] Give a task a priority #p2
- [ ] Open the Task Board to see every task

## Links
- Link to another note: [[Meeting notes]]

## Project
Project: Example project, Value: 10000, Currency: usd

## Map
- Press Map in the top bar to see this page as a mind map.
`,
  },

  slides: {
    id: 'slides',
    label: 'MarkMap Slides',
    shortLabel: 'Slides',
    templateLabel: 'Pandoc Templates',
    defaultFileName: 'slides.md',
    showWorkspace: false,
    showJournalControls: false,
    showPandocTools: true,
    defaultMarkdown: buildSlidesStarterMarkdown(),
  },
};

export function getAppContext(contextId) {
  return APP_CONTEXTS[contextId] || APP_CONTEXTS.editor;
}

export function getStoredAppContextId() {
  try {
    const stored = localStorage.getItem(APP_CONTEXT_STORAGE_KEY) || 'journal';
    const normalized = normalizeEnabledAppContextId(stored);
    if (normalized !== stored) {
      try {
        localStorage.setItem(APP_CONTEXT_STORAGE_KEY, normalized);
      } catch {
        // Ignore storage errors.
      }
    }
    return normalized;
  } catch {
    return 'journal';
  }
}

export function storeAppContextId(contextId) {
  const normalizedId = normalizeEnabledAppContextId(contextId);
  const ctx = getAppContext(normalizedId);

  try {
    localStorage.setItem(APP_CONTEXT_STORAGE_KEY, ctx.id);
  } catch {
    // Ignore storage errors.
  }

  return ctx;
}

export function applyAppContextDataset(contextId) {
  const ctx = getAppContext(contextId);
  document.documentElement.dataset.appContext = ctx.id;
  return ctx;
}
