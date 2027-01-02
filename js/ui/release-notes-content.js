// @ts-nocheck
// ================================
// Release Notes content — ALL user-visible release copy.
// Visible Release Notes text lives in this single reviewable file.
// The viewer in js/ui/release-notes.js owns display logic only.
// ================================
(function () {
  'use strict';

  function t(strings) {
    return strings.raw.join('');
  }

  // Each release entry supports:
  //   version, title, summary, changes (groups of bullets),
  //   tryIt? (snippet), uiPath? (UI action path),
  //   limitations?, helpTopic? (links to a Help topic ID).
  const RELEASES = Object.freeze([
    {
      version: '0.9.18',
      title: 'MarkmapEditor 0.9.18: Read and HTML Preview, one document surface',
      summary: t`Read and the HTML Preview now behave as one. The same note is never shown twice, Read has the same action bar as the Preview, and links in Read open their notes.`,
      expanded: false,
      changes: [
        { group: 'Read', items: [
          'Links in the Read view now work: a [[wiki link]] opens its note and you stay in Read. Before, they looked like links but did nothing.',
          'Read has the same bar as the HTML Preview: Top · Fullscreen · More ▾ (Copy text, Copy HTML, Export HTML), bottom right. Fullscreen shows the reading area across the window; Esc leaves it.',
          'Copy text and Copy HTML from Read leave out the chips and the Project card, like the Preview does.',
          'Links in Read and the Preview use your accent colour (the default blue was hard to read in dark mode).',
        ] },
        { group: 'One document, never twice', items: [
          'Switching to Read while the HTML Preview is open hides the Preview for as long as Read is on. It comes back when you return to Edit. A Preview you closed yourself stays closed.',
          'Showing the Preview while Read is on (Layout ▸ Review or Presentation) takes you back to Edit first.',
          'Read always appears: if a layout had hidden the editor pane, Read shows it.',
          'Your place is kept: the line at the top of the editor is the line at the top of Read, and back.',
        ] },
      ],
      tryIt: 'Open a note with a [[link]], show the HTML Preview, switch to Read, click the link, then press Fullscreen and Esc.',
    },
    {
      version: '0.9.17',
      title: 'MarkmapEditor 0.9.17: One look for tasks and projects in the sidebar',
      summary: t`Current Document and the Workspace panels now use the same header, group, task and project rows. Same sizes, same count pill, same chevron; a Project is the same card in both places; Workspace tasks show their status as a dot. Nothing changes in what each click does.`,
      expanded: false,
      changes: [
        { group: 'Sidebar', items: [
          'One header everywhere: chevron · icon · name · count · ⤢ (and ? on the Workspace panels). The Workspace panels no longer use small uppercase titles.',
          'Tasks: the same row in Current Document and in the Workspace Tasks panel — marker, name, priority chip, quiet sub line. Current Document keeps the checkbox and the editable priority; the Workspace panel shows a status dot (to do, ongoing, backlog, done) and the file and line on the sub line.',
          'Projects: the same card in both — badge (! when the stage or value is missing, otherwise the stage initial), name, value with the currency under it, and "stage · date". The accent bar is gone.',
          'Workspace Knowledge is no longer cut off: its badge is now the file count; the open tasks are in the tooltip.',
          'Current Document rows no longer run past the edge of the card.',
        ] },
      ],
      tryIt: 'Open a workspace note with tasks and a Project: line, then compare Current Document with the Tasks and Projects panels below it.',
    },
    {
      version: '0.9.16',
      title: 'MarkmapEditor 0.9.16: Scrolling and theme, in sync',
      summary: t`The editor, the Read view, the HTML Preview and the map now follow each other by source line. Scroll any of them and the others keep the same place; clicking a map node brings the Read view and the Preview to that heading; Edit and Read keep your place when you switch. Code blocks change with the theme at once.`,
      expanded: false,
      changes: [
        { group: 'Scrolling', items: [
          'Editor, Read view and HTML Preview follow each other in both directions. They used to follow by scroll proportion, which drifted; now they use the Markdown source line.',
          'Switching between Edit and Read keeps the same line at the top.',
          'Clicking a map node scrolls the Read view and the HTML Preview to that heading.',
          'Scrolling the Read view or the HTML Preview moves the map outline to the section on screen (it never pans, zooms or unfolds the map). Clicking or moving the cursor in the editor outlines its section.',
          'Notes with raw HTML or no headings still sync, a little less exactly.',
        ] },
        { group: 'Theme', items: [
          'Code blocks in the Read view and the HTML Preview switch between light and dark at once (before, they kept the old colours until the document was re-rendered). Export HTML still saves one fixed theme.',
        ] },
      ],
      tryIt: 'Open a long note, show the HTML Preview, and scroll either side. Then switch to Read and back.',
    },
    {
      version: '0.9.15',
      title: 'MarkmapEditor 0.9.15: Clearer Map and Read',
      summary: t`The map controls now have words and show the current Level. The cursor's heading is outlined on the map. Read and HTML Preview share one look: header chips, a reading column up to 720 px, tables that work in light and dark, and a small card for Project lines. The Preview bar keeps Top and Fullscreen; Copy text, Copy HTML and Export HTML are under More. Esc now leaves Fullscreen.`,
      expanded: false,
      changes: [
        { group: 'Map', items: [
          'Controls: − Level N + · Fit · Expand all · Fold all · Style · Hide · Fullscreen.',
          'The heading that holds your cursor is outlined on the map. It never pans, zooms or unfolds the map; if the heading is folded away, its nearest visible parent is outlined. ⋯ → Highlight map branch turns it off.',
          'Esc leaves Fullscreen (it did nothing before); the Exit Fullscreen button still works.',
        ] },
        { group: 'Read and HTML Preview', items: [
          'Header chips (type, date), a reading column up to 720 px, and tables with borders and a header row in light and dark.',
          'A Project line becomes a small card: name · value · quarter, with View in Projects when the note is in a workspace. The file is not changed, and copy/export keep the plain line.',
          'Preview bar: Top · Fullscreen · More ▾ (Copy text · Copy HTML · Export HTML). × still closes only the Preview.',
        ] },
        { group: 'Sidebar', items: ['The third button now says Workspace.'] },
      ],
      tryIt: 'Put the cursor under a heading and look at the map; then open Read or HTML Preview on a note with a Project: line.',
    },
    {
      version: '0.9.14',
      title: 'MarkmapEditor 0.9.14: Editor and sidebar fixes',
      summary: t`Small fixes after 0.9.13. The tool row menus always open on top and the row wraps on narrow screens. Find closes with a second click. The sidebar says whether the file is standalone or in a workspace, and ⤢ opens Tasks or Projects filtered to the current file.`,
      expanded: false,
      changes: [
        { group: 'Editor', items: [
          'H ▾ and More ▾ open on top and are never cut off; on a narrow editor the tool row wraps to a second line instead of hiding buttons.',
          'Find opens and closes with the same button; the × in the search bar is always visible (Esc also closes).',
          'A task typed into an empty template line now gets its automatic note on Save (⋯ opened dd/mm).',
        ] },
        { group: 'Sidebar', items: [
          'Above the file name: Standalone file, Workspace · name, or Outside workspace.',
          'Buttons: New · Open file · Open workspace.',
          '⤢ on Tasks or Projects in Current Document opens the view filtered to this file; change Source at the top to see everything. The Workspace buttons always open everything.',
        ] },
      ],
      tryIt: 'Open a workspace note with tasks and click ⤢ next to Tasks in the sidebar.',
    },
    {
      version: '0.9.13',
      title: 'MarkmapEditor 0.9.13: A calmer editor',
      summary: t`The editor is easier to read. The note header folds into one line, headings stand out, and the automatic notes the app keeps for tasks and projects become a small ⋯ chip. The tools are one row with words. Only the view changes — your file stays exactly the same.`,
      expanded: false,
      changes: [
        { group: 'Editor', items: [
          'Note header (type, date) folds into one line like ▸ meeting · 2026-12-29. Click it to open or fold. ⋯ → Fold note header turns this off.',
          'Headings are bigger and bold; #, list marks and Project: are quieter; task boxes use your accent colour; #p1/#p2/#p3 are tinted.',
          'Automatic task and project notes show as a ⋯ chip. Click it for the details, Open in Task Board/Projects, or Show raw. Put the cursor on the line to see the raw text. ⋯ → Show automatic notes shows them everywhere.',
          'One tool row with words: Find · B · I · H ▾ · ☐ Task · • List · Link · Image · More ▾ · Copy.',
        ] },
      ],
      tryIt: 'Open a meeting note, then click the ▸ header chip and a ⋯ chip.',
    },
    {
      version: '0.9.12',
      title: 'MarkmapEditor 0.9.12: Works with no internet',
      summary: t`The libraries the app uses (map, editor, Markdown, math, code colours) now ship inside the app instead of being downloaded from outside websites. The app starts and works fully offline, also on networks that block those websites. Nothing changes in how it looks or works.`,
      expanded: false,
      changes: [
        { group: 'Offline', items: [
          'Map (markmap, d3), editor (CodeMirror), Markdown (marked), math (KaTeX + fonts) and code colours (Shiki, highlight.js) load from the app folder (vendor/).',
          'The offline cache stores the same local copies; no outside request is needed at start.',
          'Nothing else changes: same versions of every library, same look, same exports.',
        ] },
      ],
    },
    {
      version: '0.9.11',
      title: 'MarkmapEditor 0.9.11: New note, templates, Quick guide and Playground',
      summary: t`One New button opens a window with Today and Named, and a template list. The sidebar keeps the same three buttons with or without a workspace. Welcome follows your theme colour and shows real examples; the Quick guide explains the basics on one screen and the Playground is a note with every syntax to try.`,
      expanded: false,
      tryIt: '- [ ] Send the quote #p1',
      changes: [
        { group: 'New note', items: [
          'New → Today: one note per day, reopened all day. New → Named: a note per meeting or topic. Alt+N opens the window, Alt+T opens Today directly.',
          'Templates: Empty, Capture, Meeting notes, Weekly review, Project, plus your own .md files in a templates/ folder ({{title}}, {{date}}).',
          'New notes start with type (and date / knowledge when chosen) — nothing else. Works without a workspace too: Save asks where to keep it.',
          'Sidebar: New · Open file · Workspace in both states.',
        ] },
        { group: 'Start', items: [
          'Welcome uses the theme accent and the app icon, with three small Markdown examples.',
          'Quick guide (Welcome or ⋯): six cards — Markdown, Map, Tasks, Projects, Links, Report.',
          'Playground (Welcome or ⋯): every syntax in one note; the map shows five branches. It opens by itself on the very first start, unsaved.',
        ] },
        { group: 'Fixes', items: ['The starter Project line used a format the app does not read; it now uses Project: Name [value CUR].'] },
      ],
    },
    {
      version: '0.9.10',
      title: 'MarkmapEditor 0.9.10: Add image works again',
      summary: t`Add image opens one window with the two sources it always had: a local picture (choose, paste or drop) or an online picture (direct link). Local pictures are saved in an assets folder next to the note with an automatic file name; you choose the name shown in the note. Local pictures now show in Read, HTML Preview and the map.`,
      expanded: false,
      tryIt: '![Rack photo](./assets/2026-12-29-1430-rack-photo.png)',
      changes: [
        { group: 'Images', items: [
          'Local picture: choose a file, paste or drop it — saved as assets/<date-time>-<name>.<ext> next to the note.',
          'Online picture: direct link check (.png .jpg .jpeg .gif .webp .svg .avif); pages and data: links are refused with the reason.',
          'Name: taken from the file or link name (or the note title for pasted screenshots); edit it in the window or later in the note.',
          'Read, HTML Preview, Reader and the map show local pictures, including old ../assets/images links. Copy HTML keeps the paths.',
        ] },
        { group: 'Fixes', items: ['The Add image button did nothing (its script was never loaded since it was moved out of main.js).', 'Same file name twice now gives name-2.png (was name.png-2).'] },
      ],
    },
    {
      version: '0.9.9',
      title: 'MarkmapEditor 0.9.9: Under the Hood',
      summary: t`No visible changes. The large main program file was split into 13 smaller files, one shared escape helper replaces nine copies, and the CTX log line is written only when something changes. This makes the next 1.0 steps faster and safer.`,
      expanded: false,
      changes: [
        { group: 'Under the hood', items: [
          'js/main.js: 15,600 → about 2,400 lines; functions moved unchanged into js/main/*.js.',
          'One escape helper (js/core/escape.js) used by nine modules; output identical.',
          'Logs: the CTX line appears only when the context state changes.',
        ] },
      ],
    },
    {
      version: '0.9.8',
      title: 'MarkmapEditor 0.9.8: Cleanup',
      summary: t`Housekeeping before 1.0. Workspace Tasks rows now use two lines (task, then heading · file:line). The Workspace Knowledge numbers no longer spill out of the panel. The Task Board To do title follows your accent colour. Old code paths that were no longer used were removed.`,
      expanded: false,
      changes: [
        { group: 'Sidebar', items: [
          'Workspace Tasks: two lines per task — name, then breadcrumb · file:line.',
          'Workspace Knowledge: the title shortens with … so the numbers always fit.',
          'Notes: the file name shortens with … so every note stays on 2 lines.',
          'Report Reader: Back to Composer and Save turn accent on hover.',
        ] },
        { group: 'Look', items: ['Task Board: the To do column title uses the accent colour.'] },
        { group: 'Under the hood', items: [
          'Removed the old Workspace Tasks renderer.',
          'HTML Preview buttons are placed in the page directly instead of being moved at startup.',
        ] },
      ],
    },
    {
      version: '0.9.7',
      title: 'MarkmapEditor 0.9.7: Cleaner Sidebar, One Back Button, Accent Colour',
      summary: t`The Sidebar now has three clear regions: workspace, current document and workspace panels. Notes show the name and the file on two lines, projects show status, stage and date, and value in columns with a total. Every expanded view has the same ← Back to Workspace button at the top left. Pick an accent colour in the ⋯ menu.`,
      expanded: false,
      changes: [
        { group: 'Sidebar', items: [
          'Three framed regions; thin lines between panels and items.',
          'Notes: name, then file · date; one line when the file repeats the name.',
          'Projects: ! or dot, name with stage · date, value with currency; total per currency.',
          'Current Document: icon actions on the name line, path · date below; priority shown only when set (tap P to set).',
          'Workspace Knowledge: compact numbers.',
        ] },
        { group: 'Views', items: [
          'Task Board, Projects, Workspace Index and Report Composer share one ← Back to Workspace button, top left.',
          'Projects back label fixed (showed code text).',
        ] },
        { group: 'Look', items: ['⋯ → Accent: Teal (default), Blue, Indigo, Green, Orange, Rose, Slate; remembered on this device.'] },
      ],
    },
    {
      version: '0.9.6',
      title: 'MarkmapEditor 0.9.6: Breadcrumbs, Teal Accent, App Icon',
      summary: t`Breadcrumbs now show heading context under tasks in Current Document and Report Composer. New teal accent and the app icon appear in the top bar and Welcome. Find Files no longer shows a misleading heading path. Weekly reports now pick Ongoing tasks plus tasks Done, New, Due or Overdue in the period (Backlog only by hand). The Task Board opens full screen with ← Back. Opening a note no longer rebuilds the whole workspace index.`,
      expanded: false,
      changes: [
        {
          group: 'Breadcrumbs',
          items: [
            'Current Document task rows show heading breadcrumb (e.g. "Leon › September"); clicking the name still goes to the line.',
            'Report Composer task rows show the breadcrumb under the task name.',
            'headingPathAt uses heading-level stacking; sibling headings no longer chain.',
          ],
        },
        {
          group: 'Look & Feel',
          items: [
            'New teal accent (#1F7A72 light, #5CC4B6 dark) across buttons, tabs, focus rings, checkboxes, and Report links/peek.',
            'App icon in the top bar and Welcome header; Welcome action icons are coloured.',
            'Find Files shows filename/path only — no heading breadcrumb.',
          ],
        },
      ],
    },
    {
      version: '0.9.5',
      title: 'MarkmapEditor 0.9.5: Report Tables, Source Peek, Back to Report',
      summary: t`Version 0.9.5 completes the Reports workflow. Generate a Report and click any name to peek at its source at the line; "Open in editor" opens the file, and "← Report" brings you back. The superscript ¹ jumps to the numbered Sources list, and ⤢ opens Projects or the Task Board and they return to the report. In the Composer, only the checkbox toggles inclusion; the name opens the peek. Dark menus, the CodeMirror search panel in dark mode, and the Report hiding correctly when you leave it are fixed.`,
      expanded: true,
      changes: [
        {
          group: 'Reports',
          items: [
            'Projects are grouped by Stage, with per-currency subtotals and totals.',
            'Tasks are grouped by Status and sorted by priority.',
            'Notes are grouped by reason.',
            'One-word reasons (Order, Due, Open, Done, Dated…) in the Composer and the report.',
            'Group and Sort for each section, saved with the report. The Composer shows the same order as the report.',
            'Tasks without a due date show their note date (italic).',
            'Click any name to peek at its source at the line. "Open in editor" opens the file, and "← Report" brings you back.',
            'The superscript ¹ jumps to the numbered Sources list.',
            '⤢ opens Projects (full screen) or the Task Board, and they return to the report.',
            'In the Composer, only the checkbox toggles inclusion; the name opens the peek.',
          ],
        },
        {
          group: 'Fixes',
          items: [
            'Dark menus.',
            'The CodeMirror search panel in dark mode.',
            'The report hides correctly when you leave it.',
          ],
        },
      ],
      tryIt: t`Generate a report → click a task name → the peek shows the line → Open in editor → ← Report.`,
      uiPath: 'Journal → Reports → Generate Report → click a task name → Open in editor → ← Report',
    },
    {
      version: '0.9.4',
      title: 'MarkmapEditor 0.9.4: New Welcome, Short Starter, Read Refresh',
      summary: t`Version 0.9.4 replaces the Welcome screen with one short card, opens new documents with a short starter, and keeps Read in sync when you switch documents.`,
      expanded: true,
      changes: [
        {
          group: 'Welcome',
          items: [
            'One card: Open workspace, New document, Open file.',
            'Tasks, Links and Map tips on first use; your last files under Recent afterwards.',
            'Reopen it any time from ⋯ → Welcome; Show at startup is remembered.',
          ],
        },
        {
          group: 'Starter document',
          items: [
            'New document opens a 15-line starter as untitled.md with a task, a link, a project and a map example.',
          ],
        },
        {
          group: 'Read view',
          items: [
            'In Read, New document, New note, Open file and Recent now show the new content immediately.',
          ],
        },
        {
          group: 'Help',
          items: [
            'Help no longer mentions the old Editor / Journal / Slides selector; it describes the top bar and Welcome.',
          ],
        },
      ],
      tryIt: t`Open ⋯ → Welcome, pick a file under Recent, then press Read — the new file is shown.`,
      uiPath: '⋯ → Welcome',
    },
    {
      version: '0.9.3',
      title: 'MarkmapEditor 0.9.3: Report Period Sync, Content Zoom, Sidebar Badge',
      summary: t`Version 0.9.3 syncs the Report period presets between the Sidebar and Configure, shows clear messages for missing or reversed date ranges, scales the Report Configure and Reader content with zoom, and shows the active period in a badge with a Help button in the Report panel header.`,
      expanded: true,
      changes: [
        {
          group: 'Sidebar Period Sync',
          items: [
            'Report Sidebar period presets (All, Last 1 month, custom From/To) now update the Report dates and stay in sync with Configure.',
            'Clear messages are shown for missing or reversed date ranges.',
          ],
        },
        {
          group: 'Report Zoom',
          items: [
            'Zoom in Report Configure and the Report Reader scales the content, not only the text.',
          ],
        },
        {
          group: 'Sidebar Badge',
          items: [
            'The Report panel header shows a badge with the active period and a Help button.',
          ],
        },
      ],
      tryIt: t`Pick Last 1 month in the Sidebar, then open Report Configure — the same dates are already set.`,
      uiPath: 'Journal → Reports → open the Report Configure; the Sidebar period presets share the same period as Configure From/To.',
    },
    {
      version: '0.9.2',
      title: 'MarkmapEditor 0.9.2: Reliability Hotfix',
      summary: t`Version 0.9.2 is a focused reliability hotfix. It corrects the Service Worker activation lifetime so owned-cache cleanup and clients.claim() both wait inside one activate event.waitUntil(), and adds the Projects Review module (js/workspace/projects-view.js) to the offline app shell. Read and Edit now synchronize through one live editor buffer: Edit renders Read from the current buffer (including dirty unsaved edits) and Edit restores the same buffer, cursor, selection and scroll, with a serialized transition guard so rapid Read/Edit commands cannot interleave. Find Files preserves Search query, cursor and focus across tag selection, tag removal and Show more/less actions. The Show more control follows the dark application theme and the Projects/Report/Archive Sidebar sections now share one consistent separator.`,
      expanded: true,
      changes: [
        {
          group: 'Service Worker',
          items: [
            'Activation lifetime corrected: owned-cache cleanup and clients.claim() both wait inside one activate event.waitUntil().',
            'Projects Review module (js/workspace/projects-view.js) added to the offline app shell so the Projects surface works on first offline launch.',
            'Fixture loader (js/workspace/fixture-loader.js) remains local test infrastructure and is not required as a production offline asset.',
            'Update Ready remains user-controlled; no unconditional skipWaiting during install.',
          ],
        },
        {
          group: 'Current Document',
          items: [
            'Read and Edit synchronize through one live editor buffer; no separate Read Markdown state and no file read or Save during mode switching.',
            'Edit renders Read from the current live editor buffer, including dirty unsaved edits; Read shows only after a successful render.',
            'Edit restores the same buffer, cursor, selection and scroll; file identity, handle and dirty state are preserved.',
            'A serialized transition guard prevents out-of-order Read/Edit transitions; the last accepted command wins.',
            'Opening another Workspace file while in Read refreshes the Read Surface and Edit shows the new file.',
          ],
        },
        {
          group: 'Workspace Knowledge',
          items: [
            'Find Files preserves Search query, cursor range and focus across tag selection, tag removal and Show more/less actions.',
            'Focus restoration is scoped to the Find Files section; unrelated Workspace refresh does not steal focus or auto-focus Search.',
          ],
        },
        {
          group: 'Sidebar',
          items: [
            'Show more/less control follows the dark application theme with existing border, text and radius tokens, visible hover and focus-visible.',
            'Projects, Report and Archive Sidebar sections now share one consistent separator.',
          ],
        },
        {
          group: 'Preserved',
          items: [
            'Report, Projects, Task, Note and Save owners preserved unchanged.',
            'Workspace Index remains a read-only overview and navigation surface.',
            'No Report Composer implementation started.',
          ],
        },
      ],
      tryIt: t`Open a Workspace Note, type a unique unsaved marker in Edit, choose Read and confirm the marker appears, then return to Edit and confirm the marker and dirty state remain. In Find Files, enter a query, place the cursor in the middle, select two tags, clear one tag, then use Show more and Show less and confirm the query, cursor and focus are preserved.`,
      uiPath: 'Open a Note → type a marker → Read → Edit → Find Files → query → tag 1 → tag 2 → clear tag → Show more → Show less.',
    },
    {
      version: '0.9.1',
      title: 'MarkmapEditor 0.9.0: Document Surface and Workspace Consistency',
      summary: t`Version 0.9.1 introduces Edit and Read modes to Current Document. Read renders current Markdown in the Editor column, including unsaved text. Edit restores selection, cursor and reading position. Opening another Note while Reading refreshes the same Read Surface. Read initially aligns with the Editor's logical reading position. Read and HTML Preview retain independent scroll and heading navigation. Editor mutation tools are hidden in Read. Workspace Note and Find Files presentation is aligned. Archive is the final Sidebar feature panel.`,
      expanded: true,
      changes: [
        {
          group: 'Current Document',
          items: [
            'Added Edit and Read modes to Current Document.',
            'Read renders current Markdown in the Editor column, including unsaved text.',
            'Edit restores selection, cursor and reading position.',
            'Opening another Note while Reading refreshes the same Read Surface.',
            'Read initially aligns with the Editor\'s logical reading position.',
            'Read and HTML Preview retain independent scroll and heading navigation.',
            'Editor mutation tools are hidden in Read mode.',
          ],
        },
        {
          group: 'Workspace Knowledge',
          items: [
            'Aligned Workspace Note and Find Files presentation.',
            'Archive moved to final Sidebar feature panel position.',
          ],
        },
        {
          group: 'Sidebar',
          items: [
            'Sidebar order confirmed: Current Document → Workspace Knowledge → Notes → Knowledge → Tasks → Projects → Archive → Report.',
          ],
        },
        {
          group: 'Preserved',
          items: [
            'Existing Task, Project, Link and Save owners preserved unchanged.',
            'Knowledge classification (knowledge: true frontmatter) unchanged; not merged into Workspace Knowledge.',
            'Archive behavior unchanged.',
          ],
        },
      ],
      tryIt: t`Open a Workspace Note, choose Read in Current Document, navigate rendered headings, then return to Edit to continue from the preserved Editor position.`,
      uiPath: 'Open a Note → choose Read in Current Document → navigate rendered headings → return to Edit → verify restored position.',
      limitations: [
        'Current Document Edit/Read behavioral consistency is session-scoped, not per-file.',
        'Read has no dedicated search toolbar.',
        'Read has no dedicated fullscreen toolbar.',
        'Read has no dedicated copy toolbar.',
        'HTML Preview remains separate rather than being reused as Read.',
        'Document mode is session/context based, not per file.',
        'Selection and scroll are not stored in per-file history.',
        'A document-level Back to Top control is not included.',
        'Compact Capture and Back to Top are optional pre-1.0 candidates for evaluation after 0.9.0.',
      ],
      helpTopic: 'mode-read',
    },
    {
      version: '0.8.0',
      title: 'MarkmapEditor 0.8.0: Document and Workspace Knowledge',
      summary: t`Version 0.8.0 introduces a persistent Current Document context with document-scoped Task status cards and local read-only Task and Links details. It consolidates Workspace Index, Search, and Tags into one Workspace Knowledge panel with combined filename/path Search and multi-Tag filtering. Sidebar order is improved with Report moved after Archive.`,
      expanded: true,
      changes: [
        {
          group: 'Current Document',
          items: [
            'Added persistent Current Document context scoped to the exact active file path.',
            'Added document-scoped Task status cards: Backlog, Open, Ongoing, Done, Links In, Links Out.',
            'Added local read-only Task details with source-line navigation.',
            'Added document-scoped Links In (documents referencing the current document) and Links Out (documents referenced by the current document) details.',
            'Selecting a card opens one local transient detail region; closing it returns to the card view.',
          ],
        },
        {
          group: 'Workspace Knowledge',
          items: [
            'Consolidated Workspace Index, Search, and Tags into one expandable Workspace Knowledge panel.',
            'Added combined filename/path Search over indexed Workspace files.',
            'Added multi-Tag filtering with AND semantics across simultaneously active Tags.',
            'Tag chips use the accepted soft-green active treatment; clicking an active Tag removes the filter.',
            'Show more and Show less control the available Tags area (bounded to approximately two rows when collapsed).',
            'Results are vertically bounded and open exact-path files.',
          ],
        },
        {
          group: 'Sidebar',
          items: [
            'Improved Sidebar order: Current Document → Workspace Knowledge → Notes → Knowledge → Tasks → Projects → Archive → Report.',
            'Moved Report after Archive; Report remains a separate feature.',
            'Retired separate visible Search, Tags, and Links In panels.',
          ],
        },
        {
          group: 'Preserved',
          items: [
            'Existing Task, Project, Link and Save owners preserved unchanged.',
            'Knowledge classification (knowledge: true frontmatter) unchanged; not merged into Workspace Knowledge.',
            'Archive behavior unchanged.',
          ],
        },
      ],
      tryIt: t`Open a Workspace, select a document, then use Current Document for local Tasks and Links or expand Workspace Knowledge to search and filter files by Tags.`,
      uiPath: 'Open a document → select a Current Document card → view local details; or expand Workspace Knowledge → search by filename/path → select Tag chips to filter',
      limitations: [
        'Current Document quick Task completion and reopen remain deferred.',
        'Archived files may still contribute to active Workspace Index counts; Archive exclusion from active aggregations remains deferred.',
        'Search does not expand into Tasks, Projects, or Reports as separate domains.',
        'Related compatibility code remains internally available but visually hidden.',
        'Old Sidebar validator debt remains unresolved.',
        'Release activation remains pending owner authorization.',
      ],
      helpTopic: 'journal-current-document',
    },
    {
      version: '0.7.0',
      title: 'MarkmapEditor 0.7.0: Projects Foundation',
      summary: t`Version 0.7.0 introduces managed Projects with stable identity, Task Board source\nfiltering, and automatic Save after accepted metadata Quick Actions. Projects can be\ncreated, edited and applied from the Workspace; the Task Board filters by exact source\nfile; Pin, Unpin and Knowledge promotion save automatically.`,
      expanded: true,
      changes: [
        {
          group: 'Projects',
          items: [
            'Managed Projects foundation: stable projectId, plain and compatible bullet declarations (dash, star, plus), and fenced-code exclusion.',
            'Stage and State as separate managed fields; Value / Currency; Expected Order, Delivery and Billing.',
            'Same-source and cross-source Apply; one physical Save per changed source; failed drafts remain safe.',
            'Source navigation and route restoration; viewport preservation after Save.',
            'Expanded Projects View with collapsed summary: Project | Stage | State | Value | Order | Delivery | Billing | Source.',
            'Workspace Index Project parity: separate Stage and State, Value/Currency, Order, Delivery, Billing, Source actions.',
          ],
        },
        {
          group: 'Task Board',
          items: [
            'Responsive column widths; Task text wraps instead of overlapping controls.',
            'Source filter by exact indexed filePath; duplicate file names disambiguated by path context.',
            'All Sources uses the canonical empty filter value.',
            'Source filter composes with Status, Priority and Search filters.',
            'Selected Source survives rerender and Workspace Index refresh; scroll and board context preserved.',
            'Task movement and priority mutation with physical Save.',
          ],
        },
        {
          group: 'Workspace',
          items: [
            'Automatic physical Save after accepted metadata Quick Actions (Pin, Unpin, Promote to Knowledge, Archive).',
            'No second manual Save is normally required.',
            'Workspace Index and Sidebar refresh after successful Save.',
            'Save failure remains visible and recoverable.',
          ],
        },
        {
          group: 'Development foundation',
          items: [
            'Cline project entrypoint Rule and compact AI-state continuity files.',
            'Validation catalog with owner-to-test mapping and targeted validation profiles.',
            'Canonical regression consolidation; isolated mutation controls.',
            'Release parity (normal + strict) enforcing single version identity.',
          ],
        },
      ],
      tryIt: t`Project: Customer Expansion [800000 BRL] [27Q3]\n\nSave the source once to create managed identity;\nopen Projects; edit Stage, State, Delivery or Billing;\nApply.`,
      uiPath: 'Open a Note → add a Project declaration → Save → open Projects → Apply',
      limitations: [
        'Task-to-Project association is not implemented in this release.',
        'Subprojects and Project hierarchy remain deferred.',
      ],
      helpTopic: 'journal-projects',
    },
    {
      version: '0.6.3',
      title: 'MarkmapEditor 0.6.3: Tasks and Wiki Links Foundation',
      summary: t`Version 0.6.3 stabilizes Tasks and Wiki Links. Tasks now share one
normalized contract across Task Review and the Task Board, and a Task Board card can\nset priority directly. Wiki Links now resolve through one canonical owner, and the\nSidebar panel that showed related Notes is now a Links In panel driven by real\nresolved relationships.`,
      expanded: false,
      changes: [
        {
          group: 'Tasks',
          items: [
            'Task Review and the Task Board now read one shared Task contract, so a Task shows the same status and priority in both places.',
            'Task lifecycle dates are written conservatively: opened, started and completed are only recorded where they are actually established.',
            'Added a priority selector to every Task Board card. Choose -- for no priority, or P1, P2 or P3.',
            'Task priority is written as a visible #p1, #p2 or #p3 token on the Task line.',
            'Existing Tasks that still carry the older priority metadata continue to be read correctly, and are converted the first time you change their priority.',
            'Changing only a Task priority does not alter any lifecycle date, and never renames or rewrites a Task.',
            'When two Tasks share the same visible text, the exact one you are editing is changed, and the other is left alone.',
          ],
        },
        {
          group: 'Wiki Links',
          items: [
            'All Wiki Links are now recognized by one shared rule, so a link looks the same in the editor, in HTML Preview and in your saved Notes.',
            'Wiki Link targets resolve in a fixed order: an exact path or filename first, then a Note\'s saved H1 heading. A filename always wins over a matching title.',
            'A link is shown distinctly when its target is missing, or when more than one Note could match. A missing or ambiguous target never opens a file by guesswork.',
            'Opening a resolved Wiki Link always uses the target\'s exact file path.',
          ],
        },
        {
          group: 'Links In and Links Out',
          items: [
            'Added canonical Links Out (the Wiki Links a Note declares) and Links In (the Notes that link to it).',
            'The Sidebar panel formerly called Related is now Links In. It is driven by real resolved relationships, so a Note linked by its title is now correctly listed.',
            'Repeated links from one Note produce a single Links In row instead of duplicates.',
            'Selecting a Links In entry opens that exact source Note.',
            'Links In requires a ready Workspace Index. Before that, the panel reports that it is unavailable rather than claiming there are none.',
          ],
        },
        {
          group: 'Sidebar and Active actions',
          items: [
            'Panel separators and title weights are now consistent across the Sidebar.',
            'Related and Tags badges show a plain number.',
            'Archive and Restore now live in the Active panel.',
            'Archiving remains metadata-based: Archive a Note and Save to make the change stick.',
          ],
        },
        {
          group: 'Scope',
          items: [
            'The Links In Sidebar panel is the relationship view in 0.6.3. Richer relationship cards inside Active and the Workspace Index are planned for a later release.',
            'Markdown remains the source of truth. Nothing renames, rewrites, or creates Notes on your behalf.',
          ],
        },
      ],
      helpTopic: 'journal-links',
      tryIt: t`Open a workspace, open a Note, and type a link to another Note:
[[Alpha]]. Save, then open the Sidebar and read the Links In panel on the target
Note. On the Task Board, set a Task to P1 and the card shows P1.`,
      limitations: [
        'The Links In Sidebar panel is the relationship view in 0.6.3. Richer relationship cards inside Active and the Workspace Index are planned for a later release.',
        'Cross-file Wiki Link resolution and Links In use the saved Workspace Index, so Save after renaming or retitling a Note.',
        'When one Note links to the same target several times, the saved data counts it once, so the panel shows a single row.',
        'Archiving stays metadata-based: archive a Note and Save for the change to take effect.',
      ],
    },
    {
      version: '0.6.2',
      title: 'MarkmapEditor 0.6.2: Notes Workspace Foundation',
      summary: t`Version 0.6.2 introduces the new Workspace format. Every Markdown file
inside a workspace's notes/ folder is a Note, and Notes, Knowledge, Pinned and
Archive are views over those same files. Existing Tasks, Projects, Search, Tags,
Wiki Links, Related, Reports and Draw.io continue to work.`,
      expanded: true,
      changes: [
        {
          group: 'The new Workspace format',
          items: [
            'Introduced the new notes/ Workspace format. Open the workspace root; the root contains notes/.',
            'Unified Journals and Concepts as Markdown Notes in a single notes/ folder.',
            'Added the Notes, Knowledge, Pinned and Archive views. These are views over your existing files, not copies of them.',
            'A Note is titled by its H1 heading where present, while its filename and folder path remain its physical identity. Two Notes may share the same H1.',
          ],
        },
        {
          group: 'Creating and organizing Notes',
          items: [
            'Added Today, which opens or creates notes/YYYY-MM-DD.md. Pressing Today again on the same day reuses the same file instead of creating a second one.',
            'Added New Note, which creates a named Note. Its date can be left empty for an Undated Note, and it can be created as a Knowledge Note.',
            'If a chosen filename already exists, creation is rejected and reported; an existing Note is never overwritten.',
            'Added the Pin, Unpin, Add to Knowledge, Remove from Knowledge, Archive and Restore actions for the active Note.',
          ],
        },
        {
          group: 'How the views relate',
          items: [
            'Knowledge is a filtered view over Notes. A Note with knowledge: true also appears in Knowledge and remains visible in Notes.',
            'Pinned is an independent classification. A pinned Note is listed in Pinned and is not repeated in the dated or Undated part of Notes.',
            'Archive is reversible metadata, not deletion. An archived Note leaves the active views, still exists as a file in notes/, and appears in Archive until you Restore it.',
            'The Pin, Knowledge and Archive actions change the document you are editing. Save to write them to the file.',
          ],
        },
        {
          group: 'Corrected in this release',
          items: [
            'Corrected Note navigation: Back and Forward now reopen the Note you came from.',
            'Corrected Task Review display escaping so Task text is shown exactly as written.',
            'Corrected the Archive panel so it collapses and expands like the other Workspace panels, and remembers that choice.',
          ],
        },
        {
          group: 'Current Document and Workspace',
          items: [
            'Current Document shows the document you are editing right now. Workspace views show saved files.',
            'An unsaved title or classification change may not appear in the Workspace views until you Save. Saving rebuilds the Workspace Index.',
          ],
        },
        {
          group: 'What stayed the same',
          items: [
            'Markdown remains the canonical source; Markmap, HTML Preview, Notes, Knowledge, Archive, Reports and Draw.io are derived from it.',
            'Tasks, Projects, Search, Tags, Wiki Links, Related, Reports and Draw.io continue to work against the same Notes.',
            'A physical Save remains the owner of every metadata and Task lifecycle change.',
          ],
        },
      ],
      tryIt: t`A small workspace looks like this:

workspace-root/
  notes/
    2026-09-28.md
    Customer-Reference.md

A Knowledge Note:

\`\`\`
---
knowledge: true
---
\`\`\`

An archived Note:

\`\`\`
---
archived: true
---
\`\`\``,
      uiPath: 'Journal → Open Workspace → choose the workspace root → Notes',
      limitations: [
        'This version does not automatically migrate a workspace that still uses the older journals/ and concepts/ folders. A legacy workspace is rejected; migration is a manual conversion.',
        'Test the conversion on a copy of your workspace before applying it to the original.',
        'Archive hides a Note from the active views; it does not delete the file.',
      ],
      helpTopic: 'journal-notes',
    },
    {
      version: '0.6.1',
      title: 'MarkmapEditor 0.6.1: Foundation reliability and workflow polish',
      summary: t`Version 0.6.1 closes the 0.6.x foundation work. After a successful
installation the application starts offline with the Editor, Markmap, HTML
Preview, syntax highlighting, workspace navigation, Wiki Links, Tasks, and Help.
Updates are applied through a user-controlled Update Ready step, and several
workflow details are more reliable: mode switching, saving several new Tasks at
once, list formatting in HTML Preview, and the Update Ready card in dark mode.`,
      expanded: true,
      changes: [
        {
          group: 'Offline foundation',
          items: [
            'The core experience works offline once the application has been installed: Editor, Markmap, HTML Preview with syntax highlighting, the Workspace, Wiki Links, Tasks, and Help.',
            'Offline startup does not need a previous online session beyond the installation itself.',
            'Help and Release Notes remain available offline from the installed application.',
          ],
        },
        {
          group: 'Updates',
          items: [
            'Updates are applied through Update Ready: the card appears when a new version is ready, and you choose when to reload.',
            'The Update Ready card now follows the dark theme, so it reads as part of the interface in either appearance.',
            'While offline, update checks are skipped and resume automatically when you are online again.',
          ],
        },
        {
          group: 'Editing, modes, and Tasks',
          items: [
            'Editor and Journal keep their own unsaved text while you switch between modes.',
            'Switching modes no longer risks restoring the other mode text over the active one.',
            'Saving a document initializes lifecycle information for new Tasks it can safely recognize; pasting several new Tasks at once is supported within a conservative limit.',
            'Tasks that cannot be identified safely are left untouched instead of being changed incorrectly.',
            'Inline formatting inside HTML Preview list items renders correctly, including bold, italic, inline code, links, Wiki Links, nested lists, and formatted Task text.',
          ],
        },
        {
          group: 'What stayed the same',
          items: [
            'Markdown remains the canonical source; Markmap, HTML Preview, Reports, and visual outputs are derived from it.',
            'A physical Save remains the owner of Task lifecycle initialization; draft autosave does not replace it.',
            'Existing files, Task metadata, and workspace content are not converted or reformatted by this release.',
          ],
        },
      ],
      tryIt: t`1. Open MarkmapEditor online once after the update.
2. When Update Ready appears, select Reload.
3. Continue editing, using the Workspace, Markmap, and HTML Preview normally.
4. The installed application can reopen its core experience offline.`,
      uiPath: 'Toolbar → Update Ready → Reload (updates apply when you choose)',
      limitations: [
        'Tasks above the conservative bulk-reconciliation limit remain untouched rather than being given lifecycle information incorrectly.',
        'Duplicate or otherwise ambiguous Tasks may remain untouched when a safe identity cannot be established.',
        'HTML Preview math rendering is outside this release and continues to follow the currently documented Markmap-oriented behavior.',
        'Offline support covers the core application surfaces; it is not a guarantee that every external or optional function is available offline.',
      ],
      helpTopic: 'mode-editor',
    },
    {
      version: '0.6.0',
      expanded: false,
      title: 'MarkmapEditor 0.6.0: Help and Release Notes',
      summary: t`Version 0.6.0 introduces mode-aware Help, contextual guidance for key Journal
features, permanent Release Notes, and one-time What's New notices. It also
delivers the completed Reports workflow, including structured Report Notes,
custom Template Fields, safer Report transitions, and formatted content in
eligible Draw.io template cells.`,
      expanded: true,
      changes: [
        {
          group: 'Help and guidance',
          items: [
            'Mode-aware Help (?) in the toolbar shows Editor, Journal, or Slides content for the active mode.',
            'Contextual guidance (?) is available in the Reports, Projects, Tasks, and Related panels.',
            'All Help text lives in one reviewable content file; panel modules store only topic IDs.',
          ],
        },
        {
          group: 'Reports',
          items: [
            'Generate a fresh virtual Report from a date range over completed Tasks and parsed Projects.',
            'Report Notes support inline and multiline fields; a blank note template starts each Report.',
            'Custom fields are preserved under ## Template Fields for Draw.io reconciliation.',
            'Invalid field structure blocks generation so text is never silently lost.',
            'Simple values remain plain text, even in a cell that supports formatted content; Markdown conversion is used only when supported formatting or structure is present.',
          ],
        },
        {
          group: 'Draw.io reporting',
          items: [
            'Reconcile a Report into a Draw.io template; eligible cells accept safe Markdown-derived fragments.',
            'Unsupported content in a cell falls back to plain text.',
            'The Draw.io UI path is: Journal → Reports → Generate Report → Reconcile Draw.io Template → Choose Template → Generate Draw.io → Save As.',
          ],
        },
        {
          group: 'Updates',
          items: [
            'MarkmapEditor now presents a MAJOR.MINOR.PATCH product version (0.6.0) instead of a cache label.',
            'Safer Report transitions run a single coordinated Save / Discard / Cancel decision before replacing the active Report.',
            'One-time What\'s New shows the current release once after update; Welcome and What\'s New never appear together.',
            'Earlier vNN values were cache identities, not semantic product versions, and are not reconstructed as Release Notes entries.',
          ],
        },
      ],
      tryIt: t`{{summary}}:
**Brazil remains the priority market.**

This period focused on:

- supplier qualification
- installation planning
{{/summary}}

{{highlights}}: Supplier qualification progressed.

{{customer message}}:
The customer requested:

- revised pricing
- an updated schedule
{{/customer message}}

{{account ref}}: ACME-42`,
      uiPath: 'Journal → Reports → set From/To dates → choose Projects scope → enable Sections → paste Notes → Generate Report',
            limitations: [
        'Report generation requires an open workspace.',
        'At least one Report section must be enabled.',
        'The Report date range must be a valid, non-reversed YYYY-MM-DD range.',
        'Draw.io cell formatting supports a restricted safe subset only; headings, code, links, images, tables, blockquotes, and raw HTML fall back to plain text.',
        'Projects are read-only in this release; there is no Project editor or managed Project metadata yet.',
      ],
      helpTopic: 'journal-reports',
    },
  ]);

  // Newest first. The current release opens expanded; older releases open
  // collapsed.
  const RELEASES_NEWEST_FIRST = Object.freeze(
    RELEASES.slice().sort((a, b) => {
      const av = a.version.split('.').map(Number);
      const bv = b.version.split('.').map(Number);
      for (let i = 0; i < Math.max(av.length, bv.length); i++) {
        const aN = av[i] || 0;
        const bN = bv[i] || 0;
        if (aN !== bN) return bN - aN;
      }
      return 0;
    })
  );

  const RELEASE_NOTES_SUBTITLE = 'See what changed in each MarkmapEditor release.';

  (function expose() {
    try {
      globalThis.MME_RELEASE_NOTES = Object.freeze({
        releases: RELEASES_NEWEST_FIRST,
        subtitle: RELEASE_NOTES_SUBTITLE,
      });
      window.MME_RELEASE_NOTES = globalThis.MME_RELEASE_NOTES;
    } catch {}
  })();
})();
