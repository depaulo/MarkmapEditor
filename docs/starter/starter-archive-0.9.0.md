# 🧠 Welcome to MarkmapEditor

MarkmapEditor is a Markdown-first workspace for writing, organizing ideas, exploring documents as interactive mindmaps, and creating useful outputs from the same source.

This document is editable. Try changing a heading, adding a list item, or writing a new section. The Markmap and HTML Preview update from your Markdown.

## 🎯 What can I do here?

Use MarkmapEditor to:

- write and edit Markdown;
- explore document structure as an interactive mindmap;
- preview the rendered document as HTML;
- keep journals, concepts, Tasks, links, and Projects in a local workspace;
- generate structured Reports;
- create editable Draw.io Report outputs;
- prepare presentation source in Slides mode.

Your Markdown remains the source of truth. Markmap, HTML Preview, Reports, and visual outputs are derived from it.

## 🚀 Start here

1. Edit this document in the Editor pane.
2. Add or rename a heading.
3. Watch the Markmap update.
4. Open HTML Preview to see the rendered document.
5. Use **Open** to choose an existing Markdown file.
6. Use **Save** to save changes to the current writable file.
7. Switch to **Journal** or **Slides** when you want a different workflow.

You can always select **?** in the toolbar for Help about the active mode.

## 🗺️ Understand the three views

### Editor

The Editor contains the canonical Markdown source. Make document changes here.

### Markmap

The Markmap turns headings and nested content into a visual structure. Select a node to navigate back to the related Markdown.

### HTML Preview

HTML Preview shows the document as rendered content, including headings, lists, tables, links, images, and code blocks.

The three views represent the same document. The Markdown in the Editor remains authoritative.

## ✍️ Try Markdown

Edit the examples below and observe how the other views respond.

### Headings

Headings define the document structure and become branches in the Markmap.

```markdown
# Document title

## Main section

### Subsection

#### Detail
```

### Emphasis

```markdown
**Bold text**

*Italic text*

***Bold and italic text***

~~Strikethrough~~ text

`Inline code`
```

Rendered examples:

- **Bold text**
- *Italic text*
- ***Bold and italic text***
- ~~Strikethrough~~
- `Inline code`

### Bullet lists

```markdown
- First item
- Second item
  - Nested item
  - Another nested item
- Third item
```

- First item
- Second item
  - Nested item
  - Another nested item
- Third item

### Numbered lists

```markdown
1. Confirm the scope
2. Review the proposal
3. Schedule the next meeting
```

1. Confirm the scope
2. Review the proposal
3. Schedule the next meeting

### Tasks

A Task begins as a normal Markdown checkbox:

```markdown
- [ ] Open Task
- [x] Completed Task
```

Try these Tasks:

- [ ] Add a new section to this document
- [ ] Open HTML Preview
- [ ] Explore the Markmap controls
- [x] Open MarkmapEditor

In Journal mode, Tasks can also appear in Task Review and Task Board.

### Blockquotes

```markdown
> Markdown should remain simple enough to read as plain text.
>
> Visual tools should help without taking ownership away from the source.
```

> Markdown should remain simple enough to read as plain text.
>
> Visual tools should help without taking ownership away from the source.

### Links

A standard Markdown link:

```markdown
[Markmap website](https://markmap.js.org/)
```

A workspace Wiki Link:

```markdown
[[Customer Name]]
[[Project Name|Open Project]]
```

Wiki Links are most useful in Journal mode, where they connect journals and concepts in the active workspace.

### Tables

```markdown
| Item | Status | Owner |
|---|---|---|
| Proposal | In progress | Commercial |
| Scope | Review | Technical |
| Meeting | Planned | Team |
```

| Item | Status | Owner |
|---|---|---|
| Proposal | In progress | Commercial |
| Scope | Review | Technical |
| Meeting | Planned | Team |

### Code blocks

Use three backticks and optionally include the language name:

````markdown
```javascript
function greet(name) {
  console.log(`Hello, ${name}`);
}
```
````

```javascript
function greet(name) {
  console.log(`Hello, ${name}`);
}
```

HTML Preview can apply syntax highlighting to supported code blocks.

### Images

Use a standard Markdown image reference:

```markdown
![Description](./images/example.png)
```

In a Journal workspace, local images are normally stored in the workspace assets folder. Use **Add Image** to create the appropriate reference.

### Math

Inline math:

```markdown
$x = {-b \pm \sqrt{b^2-4ac} \over 2a}$
```

Block math:

```markdown
$$
E = mc^2
$$
```

Math is currently intended primarily for the Markmap view. HTML Preview may display the source syntax rather than rendered math.

## 📁 Open and save files

### Open

Use the Open menu to:

- create a new document;
- browse for a Markdown file;
- reopen a recent writable file;
- clear a recovery draft when necessary.

### Save

Select **Save** to overwrite the current writable Markdown file.

If the active document does not have a writable file handle, MarkmapEditor uses **Save As**. Canceling Save As leaves the document unchanged.

### Recovery drafts

MarkmapEditor may store a local recovery draft when there are unsaved changes. A recovery draft helps prevent accidental loss, but it does not replace saving the physical Markdown file.

## 📓 Journal mode

Journal mode adds a local workspace around Markdown.

Use Journal mode to:

- capture daily notes;
- maintain persistent concept pages;
- connect pages with Wiki Links;
- review Tasks;
- browse Tags and related pages;
- manage Projects;
- generate Reports.

Start with:

1. Switch to **Journal**.
2. Select **Open Workspace**.
3. Choose a local workspace folder.
4. Select **Today** to open or create today's journal.
5. Use **New Concept** for a persistent knowledge page.

Contextual **?** buttons provide detailed guidance for Reports, Projects, Tasks, and Related pages.

## 📊 Slides mode

Slides mode helps prepare presentation-oriented Markdown for an external Pandoc workflow.

Use Slides mode to:

- structure slides in Markdown;
- add speaker notes;
- create columns and presentation layouts;
- export Slides Markdown;
- convert the exported source with Pandoc and a PowerPoint reference template.

Slides mode keeps presentation content editable as Markdown.

## 🎨 Adjust the workspace

Use the toolbar and pane controls to:

- show or hide the Editor;
- show or hide the Markmap;
- open HTML Preview;
- resize panes;
- use fullscreen or focused views;
- change Markmap appearance;
- switch between light and dark themes;
- export supported outputs.

Most controls stay close to the pane or feature they affect.

## 🧭 Where should I go next?

If you want to write a normal Markdown file:

> Continue editing this document or select **Open**.

If you want journals, concepts, Tasks, links, Projects, and Reports:

> Switch to **Journal** and open a workspace.

If you want presentation source:

> Switch to **Slides**.

If you want to understand a feature:

> Select **?** in the toolbar or the contextual **?** beside that feature.

If you want to see what changed:

> Select **✨ Release Notes**.

## ✅ Your turn

Try one of these:

- rename this document;
- add a heading;
- create a nested list;
- add an open Task;
- open HTML Preview;
- hide and restore a pane;
- switch to Journal mode;
- return to Editor and continue writing.

MarkmapEditor works best when Markdown stays simple and the visual tools remain derived from it.


---

## 🧪 Markdown examples / test area

### Formatting

- `inline code`
- **bold**
- *italic*
- ***bold italic***
- ~~strikethrough~~
- [example link](https://example.com)
- ==highlight syntax example==
- H~2~O
- E = mc^2

### Checklists

- [ ] Open an existing Markdown file
- [ ] Edit content
- [ ] Save changes
- [ ] Test Hot Reload with another editor
- [ ] Export Markdown
- [ ] Export SVG
- [ ] Export HTML Preview

### Table

| Header 1 | Header 2 |
|----------|----------|
| Cell 1   | Cell 2   |
| Cell 3   | Cell 4   |

### Block quote

> This is the first level of quoting.
>> This is a nested blockquote.

### Code block

~~~python
def hello_world():
    print("Hello, World!")
~~~

### JavaScript code block

~~~js
function greet(name) {
  console.log(`Hello, ${name}`);
}
~~~

### Math syntax examples

- Inline KaTeX syntax: $x = {-b \pm \sqrt{b^2-4ac}\over 2a}$

Block KaTeX syntax:

$$
E = mc^2
$$

> Note: math renders in the mindmap. HTML Preview math rendering is still pending.

---

    </textarea
        >
      </div>
      <div class="splitter" id="splitEditor"></div>
      <div id="viewer">
        <button
          id="btnHtmlEdgeOpen"
          type="button"
          title="Open HTML Preview"
          aria-label="Open HTML Preview"
        >
          ⟨/⟩
        </button>
        <button id="btnEditorEdgeOpen" type="button" title="Show Editor" aria-label="Show Editor">
          ›
        </button>
        <div id="mapPane">
          <div id="mapOverlayControls" aria-label="Mindmap controls">
            <button id="mapBtnLevelUp" type="button" title="Expand one level">➕</button>
            <button id="mapBtnLevelDown" type="button" title="Collapse one level">➖</button>
            <button id="mapBtnFit" type="button" title="Fit map">🎯</button>
            <button id="mapBtnExpandAll" type="button" title="Expand all">🔼</button>
            <button id="mapBtnCollapseAll" type="button" title="Collapse all">🔽</button>
            <button id="mapBtnStyle" type="button" title="Map style">🎨</button>
          </div>

          <svg id="mapSvg"></svg>
        </div>

        <div class="splitter" id="splitHtml"></div>
        <div id="htmlPane">
          <button
            id="btnHtmlClose"
            type="button"
            title="Close HTML Preview"
            aria-label="Close HTML Preview"
          >
            ×
          </button>

          <div id="htmlOverlayControls" hidden>
            <button
              id="htmlBtnCopyText"
              type="button"
              title="Copy rendered text"
              aria-label="Copy rendered text"
            >
              📋<span class="htmlIconBadge" aria-hidden="true">Aa</span>
            </button>

            <button id="htmlBtnCopyHtml" type="button" title="Copy HTML" aria-label="Copy HTML">
              📋<span class="htmlIconBadge" aria-hidden="true"></></span>
            </button>

            <button id="htmlBtnExport" type="button" title="Export HTML" aria-label="Export HTML">
              ⬇️
            </button>

            <button
              id="htmlBtnTop"
              type="button"
              title="Scroll HTML preview to top"
              aria-label="Scroll HTML preview to top"
            >
              ⤒
            </button>
          </div>
        </div>
      </div>
    </div>
    <div id="logs">
      <div id="logsHeader">
        <span id="logsTitle">Logs</span>

        <div id="logsActions">
          <button id="btnCopyLogs" type="button" title="Copy logs" aria-label="Copy logs">
            Copy
          </button>

          <button id="btnClearLogs" type="button" title="Clear logs" aria-label="Clear logs">
            Clear
          </button>

          <button id="btnCloseLogs" type="button" title="Close logs" aria-label="Close logs">
            ×
          </button>
        </div>
      </div>

      <pre id="log"></pre>
    </div>
    <div id="toast" role="status" aria-live="polite"></div>

    <div
      id="mapStyleModal"
      class="styleModal"
      style="display: none"
      aria-modal="true"
      role="dialog"
    >
      <div class="styleModalPanel">
        <div class="styleModalHeader">
          <div>
            <div class="styleModalTitle">🎨 Map Style</div>
            <div class="styleModalSub">Theme, layout density, node length, and link style</div>
          </div>
          <button id="mapStyleClose" type="button" title="Close">×</button>
        </div>

        <div class="styleModalBody">
          <section class="styleSection">
            <h3>Theme</h3>
            <div id="mapStyleThemeOptions" class="styleOptionGrid"></div>
          </section>

          <section class="styleSection">
            <h3>Layout</h3>
            <div id="mapStyleLayoutOptions" class="styleOptionGrid"></div>
          </section>

          <section class="styleSection">
            <h3>Node length</h3>
            <div id="mapStyleNodeLengthOptions" class="styleOptionGrid"></div>
          </section>

          <section class="styleSection">
            <h3>Links</h3>
            <div id="mapStyleLinkOptions" class="styleOptionGrid"></div>
          </section>
        </div>

        <div class="styleModalFooter">
          <button id="mapStyleReset" type="button">Reset to Default</button>
          <button id="mapStyleApply" type="button">Apply</button>
        </div>
      </div>
    </div>

    <script type="module">
      import { transformLayouts } from './js/export/pandoc-layout-engine.js';
      globalThis.transformLayouts = transformLayouts;
    </script>

    <script type="module">
      import {
        getStoredAppContextId,
        getAppContext,
        storeAppContextId,
        applyAppContextDataset,
      } from './js/core/context.js';

      function getUrlModeParam() {
        try {
          const url = new URL(window.location.href);
          const mode = String(url.searchParams.get('mode') || '').toLowerCase();

          if (['editor', 'journal', 'slides'].includes(mode)) {
            return mode;
          }
        } catch {}

        return '';
      }

      const urlMode = getUrlModeParam();
      const initialContextId = urlMode || getStoredAppContextId();

      const ctx = applyAppContextDataset(initialContextId);

      // workspace UI empty/ready state (Stage 7.5)
      document.documentElement.classList.add('workspace-empty');

      globalThis.APP_CONTEXT_API = {
        getStoredAppContextId,
        getAppContext,
        storeAppContextId,
        applyAppContextDataset,
      };

      globalThis.currentAppContextId = ctx.id;

      // Reflect URL mode in the selector if present and valid.
      if (urlMode) {
        try {
          const select = document.getElementById('appContextSelect');
          if (select) select.value = ctx.id;
        } catch {}
      }
    </script>
    <script type="module" src="./js/workspace/workspace-highlight.js"></script>
    <script src="./js/app/script-loader.js"></script>

    <script type="module" src="./js/editor/codemirror-bootstrap.js"></script>

    <script type="module" src="./js/workspace/workspace-controller.js"></script>

    <!-- Named Note Modal (ACT 5) -->
    <div
      id="namedNoteModal"
      class="namedNoteModalOverlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="namedNoteModalTitle"
      style="display: none;"
    >
      <div class="namedNoteModal">
        <div class="namedNoteModalHeader">
          <span id="namedNoteModalTitle" class="namedNoteModalTitle">New Note</span>
          <button
            id="namedNoteClose"
            type="button"
            class="namedNoteModalClose"
            aria-label="Close"
          >×</button>
        </div>

        <div class="namedNoteModalBody">
          <label class="namedNoteField" for="namedNoteName">
            <span class="namedNoteFieldLabel">Name</span>
            <input
              id="namedNoteName"
              class="namedNoteInput"
              type="text"
              autocomplete="off"
              spellcheck="false"
              placeholder="Note name"
            />
          </label>

          <label class="namedNoteField" for="namedNoteDate">
            <span class="namedNoteFieldLabel">Note date</span>
            <input
              id="namedNoteDate"
              class="namedNoteInput"
              type="date"
            />
          </label>

          <label class="namedNoteCheckbox" for="namedNoteKnowledge">
            <input id="namedNoteKnowledge" type="checkbox" />
            <span>Knowledge</span>
          </label>

          <p id="namedNoteError" class="namedNoteError" role="alert"></p>
        </div>

        <div class="namedNoteModalFooter">
          <button id="namedNoteCancel" type="button" class="namedNoteBtn">Cancel</button>
          <button id="namedNoteCreate" type="button" class="namedNoteBtn primary">Create Note</button>
        </div>
      </div>
    </div>

    <!-- Template Editor Modal -->

    <div
      id="tplModal"
      style="
        display: none;
        position: fixed;
        inset: 0;
        background: rgba(0, 0, 0, 0.45);
        z-index: 20000;
      "
    >
      <div
        style="
          position: absolute;
          left: 50%;
          top: 50%;
          transform: translate(-50%, -50%);
          width: min(920px, 92vw);
          height: min(720px, 86vh);
          background: var(--menu-bg);
          color: var(--text);
          border: 1px solid var(--menu-border);
          border-radius: 12px;
          box-shadow: 0 16px 60px rgba(0, 0, 0, 0.28);
          display: flex;
          flex-direction: column;
          overflow: hidden;
        "
      >
        <div
          style="
            display: flex;
            align-items: center;
            gap: 10px;
            padding: 10px 12px;
            border-bottom: 1px solid var(--menu-border);
          "
        >
          <strong
            id="tplModalTitle"
            style="
              font-size: 14px;
              flex: 1;
              white-space: nowrap;
              overflow: hidden;
              text-overflow: ellipsis;
            "
            >Edit template</strong
          >
          <button id="tplModalCancel" type="button" style="height: 30px">Cancel</button>
          <button id="tplModalSave" type="button" style="height: 30px">Save</button>
        </div>
