# Playground

Everything MarkmapEditor understands, in one note. You type **Markdown** — plain text with a few marks — and the app builds the map, the tasks, the projects and the report from it.

This note is not saved anywhere until you save it. Edit anything; reopen a fresh copy any time from ⋯ → Playground.

> Tip: this note is long on purpose. Press **Map**: it shows only five branches. Click a branch to open it, click a node to jump to its line. On big notes the map is faster than scrolling.

## 1 · Write in Markdown

### Headings

A heading is a line that starts with `#`. More `#` = deeper level. Every heading becomes a branch of the map.

```markdown
# Note title
## Section
### Subsection
#### Detail
```

### Text

```markdown
**bold**   *italic*   ***both***   ~~strike~~   `code`
```

**bold** · *italic* · ***both*** · ~~strike~~ · `code`

### Lists

```markdown
- Item
  - Nested item (indent two spaces)
- Item

1. First
2. Second
```

- Customer call
  - Pricing questions
  - Delivery date
- Internal review

1. Confirm the scope
2. Send the proposal

### Quotes

> A quote starts with `>`.
> Useful for what the customer said, word for word.

### Tables

```markdown
| Item     | Status      | Owner      |
|----------|-------------|------------|
| Proposal | In progress | Commercial |
```

| Item     | Status      | Owner      |
|----------|-------------|------------|
| Proposal | In progress | Commercial |
| Scope    | Review      | Technical  |

### Code

````markdown
```javascript
console.log('hello');
```
````

```javascript
console.log('hello');
```

### Math

```markdown
Inline: $E = mc^2$
```

Inline: $E = mc^2$ — math shows in the map.

## 2 · The map

### How it works

- `#` title = the centre of the map
- `##` headings = main branches
- `###` headings, lists = sub-branches
- The map starts folded at the main branches

### Moving around

- Click a node to jump to its line in the editor
- Click the small circle on a node to open or close it
- ➕ / ➖ open or close one level, 🎯 fits the map, 🔼 / 🔽 open or close all
- 🎨 changes the map style

### Good habits

- Keep headings short — they are the map labels
- Put details in lists under a heading, not in the heading
- One note per meeting or topic keeps maps small

## 3 · Tasks

### Write a task

A task is a list item with a box:

```markdown
- [ ] Send the quote to Customer A
- [x] Book the site visit
```

- [ ] Example task — tick this box
- [x] Example task already done

### Priority

Add `#p1`, `#p2` or `#p3` anywhere on the line (p1 = most urgent):

```markdown
- [ ] Call Customer A about the delivery date #p1
```

### Sub-tasks

Indent a task under another one:

```markdown
- [ ] Prepare the proposal
  - [ ] Get supplier prices
  - [ ] Check freight cost
```

### Where tasks show up

- **Current document** (sidebar): tasks of this note
- **Task Board** (workspace): every task of every note, by status
- Status (Backlog, To do, Ongoing, Done) and priority can be changed on the board; the note line is updated for you

## 4 · Projects and links

### A project

One line starting with `Project:`. Value and quarter are optional:

```markdown
Project: Customer A Expansion [800000 BRL] [27Q3]
```

- `[800000 BRL]` = value and currency
- `[27Q3]` = expected order quarter
- Save the note once; the project appears in **Projects**, where you set stage and state

### Links between notes

```markdown
[[Customer A]]
[[Customer A|open the customer note]]
```

Type `[[` and a note name. In a workspace the link opens that note, and the other note shows "Linked from".

### Web links

```markdown
[Markmap website](https://markmap.js.org/)
```

### Pictures

Use **Add image** in the editor toolbar: a local picture is copied to an `assets/` folder next to the note; an online picture needs a direct link (.png, .jpg, …).

```markdown
![Rack photo](./assets/2026-12-29-1430-rack-photo.png)
```

## 5 · Notes, workspace and report

### Workspace

A workspace is a folder on your computer with a `notes/` folder inside. Files stay local; nothing is uploaded.

- **New → Today**: one note per day (`notes/2026-12-29.md`), reopened all day
- **New → Named**: one note per meeting or topic, with a template
- Templates: put your own `.md` files in a `templates/` folder; `{{title}}` and `{{date}}` are filled in

### Note header

New notes start with a small header between `---` lines. Only what is needed:

```markdown
---
type: meeting
date: 2026-12-29
---
```

- `type`: note, meeting, review or project
- `date`: the day of the note (used by the report period)
- `knowledge: true`: also list the note under Knowledge
- `pinned: true` keeps a note on top; `archived: true` hides it (never deletes)

### Tags

Write tags in the text, for example on a line `Tags: #customer-a #pricing`. Search finds them.

### Report

1. Open **Report** in the workspace sidebar
2. Pick a period (week, month…)
3. Tick the projects, tasks and notes to include
4. Generate — every item links back to its note

### Next

- ⋯ → **Quick guide** for the short version
- **F1** for Help
