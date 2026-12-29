// @ts-nocheck
// TPL — start content: built-in New note templates + the Playground note.
// Source of the Playground text: docs/starter/playground.md (keep both equal;
// e2e:tpl checks it).
(function () {
  'use strict';
  const BUILTINS = Object.freeze([
  {
    "id": "empty",
    "label": "Empty",
    "type": "note",
    "body": "# {{title}}\n\n"
  },
  {
    "id": "capture",
    "label": "Capture — Notes · Tasks · Projects",
    "type": "note",
    "body": "# {{title}}\n\n## Notes\n\n- \n\n## Tasks\n\n- [ ] \n\n## Projects\n\n"
  },
  {
    "id": "meeting",
    "label": "Meeting notes",
    "type": "meeting",
    "body": "# {{title}}\n\nWith: \n\n## Agenda\n\n- \n\n## Notes\n\n- \n\n## Decisions\n\n- \n\n## Tasks\n\n- [ ] \n"
  },
  {
    "id": "review",
    "label": "Weekly review",
    "type": "review",
    "body": "# {{title}}\n\nWeek of {{date}}\n\n## Done\n\n- \n\n## In progress\n\n- \n\n## Blocked\n\n- \n\n## Next week\n\n- [ ] \n"
  },
  {
    "id": "project",
    "label": "Project",
    "type": "project",
    "body": "# {{title}}\n\nProject: {{title}}\n\n## Goal\n\n- \n\n## Customer and contacts\n\n- \n\n## Tasks\n\n- [ ] \n\n## Notes\n\n- \n"
  }
]);
  const PLAYGROUND = "# Playground\n\nEverything MarkmapEditor understands, in one note. You type **Markdown** — plain text with a few marks — and the app builds the map, the tasks, the projects and the report from it.\n\nThis note is not saved anywhere until you save it. Edit anything; reopen a fresh copy any time from ⋯ → Playground.\n\n> Tip: this note is long on purpose. Press **Map**: it shows only five branches. Click a branch to open it, click a node to jump to its line. On big notes the map is faster than scrolling.\n\n## 1 · Write in Markdown\n\n### Headings\n\nA heading is a line that starts with `#`. More `#` = deeper level. Every heading becomes a branch of the map.\n\n```markdown\n# Note title\n## Section\n### Subsection\n#### Detail\n```\n\n### Text\n\n```markdown\n**bold**   *italic*   ***both***   ~~strike~~   `code`\n```\n\n**bold** · *italic* · ***both*** · ~~strike~~ · `code`\n\n### Lists\n\n```markdown\n- Item\n  - Nested item (indent two spaces)\n- Item\n\n1. First\n2. Second\n```\n\n- Customer call\n  - Pricing questions\n  - Delivery date\n- Internal review\n\n1. Confirm the scope\n2. Send the proposal\n\n### Quotes\n\n> A quote starts with `>`.\n> Useful for what the customer said, word for word.\n\n### Tables\n\n```markdown\n| Item     | Status      | Owner      |\n|----------|-------------|------------|\n| Proposal | In progress | Commercial |\n```\n\n| Item     | Status      | Owner      |\n|----------|-------------|------------|\n| Proposal | In progress | Commercial |\n| Scope    | Review      | Technical  |\n\n### Code\n\n````markdown\n```javascript\nconsole.log('hello');\n```\n````\n\n```javascript\nconsole.log('hello');\n```\n\n### Math\n\n```markdown\nInline: $E = mc^2$\n```\n\nInline: $E = mc^2$ — math shows in the map.\n\n## 2 · The map\n\n### How it works\n\n- `#` title = the centre of the map\n- `##` headings = main branches\n- `###` headings, lists = sub-branches\n- The map starts folded at the main branches\n\n### Moving around\n\n- Click a node to jump to its line in the editor\n- Click the small circle on a node to open or close it\n- ➕ / ➖ open or close one level, 🎯 fits the map, 🔼 / 🔽 open or close all\n- 🎨 changes the map style\n\n### Good habits\n\n- Keep headings short — they are the map labels\n- Put details in lists under a heading, not in the heading\n- One note per meeting or topic keeps maps small\n\n## 3 · Tasks\n\n### Write a task\n\nA task is a list item with a box:\n\n```markdown\n- [ ] Send the quote to Customer A\n- [x] Book the site visit\n```\n\n- [ ] Example task — tick this box\n- [x] Example task already done\n\n### Priority\n\nAdd `#p1`, `#p2` or `#p3` anywhere on the line (p1 = most urgent):\n\n```markdown\n- [ ] Call Customer A about the delivery date #p1\n```\n\n### Sub-tasks\n\nIndent a task under another one:\n\n```markdown\n- [ ] Prepare the proposal\n  - [ ] Get supplier prices\n  - [ ] Check freight cost\n```\n\n### Where tasks show up\n\n- **Current document** (sidebar): tasks of this note\n- **Task Board** (workspace): every task of every note, by status\n- Status (Backlog, To do, Ongoing, Done) and priority can be changed on the board; the note line is updated for you\n\n## 4 · Projects and links\n\n### A project\n\nOne line starting with `Project:`. Value and quarter are optional:\n\n```markdown\nProject: Customer A Expansion [800000 BRL] [27Q3]\n```\n\n- `[800000 BRL]` = value and currency\n- `[27Q3]` = expected order quarter\n- Save the note once; the project appears in **Projects**, where you set stage and state\n\n### Links between notes\n\n```markdown\n[[Customer A]]\n[[Customer A|open the customer note]]\n```\n\nType `[[` and a note name. In a workspace the link opens that note, and the other note shows \"Linked from\".\n\n### Web links\n\n```markdown\n[Markmap website](https://markmap.js.org/)\n```\n\n### Pictures\n\nUse **Add image** in the editor toolbar: a local picture is copied to an `assets/` folder next to the note; an online picture needs a direct link (.png, .jpg, …).\n\n```markdown\n![Rack photo](./assets/2026-12-29-1430-rack-photo.png)\n```\n\n## 5 · Notes, workspace and report\n\n### Workspace\n\nA workspace is a folder on your computer with a `notes/` folder inside. Files stay local; nothing is uploaded.\n\n- **New → Today**: one note per day (`notes/2026-12-29.md`), reopened all day\n- **New → Named**: one note per meeting or topic, with a template\n- Templates: put your own `.md` files in a `templates/` folder; `{{title}}` and `{{date}}` are filled in\n\n### Note header\n\nNew notes start with a small header between `---` lines. Only what is needed:\n\n```markdown\n---\ntype: meeting\ndate: 2026-12-29\n---\n```\n\n- `type`: note, meeting, review or project\n- `date`: the day of the note (used by the report period)\n- `knowledge: true`: also list the note under Knowledge\n- `pinned: true` keeps a note on top; `archived: true` hides it (never deletes)\n\n### Tags\n\nWrite tags in the text, for example on a line `Tags: #customer-a #pricing`. Search finds them.\n\n### Report\n\n1. Open **Report** in the workspace sidebar\n2. Pick a period (week, month…)\n3. Tick the projects, tasks and notes to include\n4. Generate — every item links back to its note\n\n### Next\n\n- ⋯ → **Quick guide** for the short version\n- **F1** for Help\n";
  globalThis.MME_START = Object.freeze({ BUILTINS, PLAYGROUND });
})();
