---
id: TASK-643
title: Show what a file's owner does in groma view <file>
status: Done
assignee:
  - '@codex'
created_date: '2026-11-02T16:18:00Z'
updated_date: '2026-12-28T19:54:44Z'
field_updated_at:
  status: '2026-12-28T19:54:44.914Z'
  assignee: '2026-12-28T19:51:04.064Z'
  content: '2026-12-28T19:54:44.914Z'
labels: []
dependencies: []
references:
  - src-core
  - src/plain-world.ts
  - docs/agent-instructions/inspect.md
  - https://github.com/MrLesk/groma.md/pull/261
modified_files:
  - test-bun/plain-view.test.ts
  - src/plain-world.ts
  - docs/agent-instructions/inspect.md
  - docs/product-model.md
type: enhancement
ordinal: 700000
workflow_history:
  - at: '2026-12-28T19:51:04Z'
    from: To Do
    status: In Progress
  - at: '2026-12-28T19:54:44Z'
    from: In Progress
    status: Done
    checked: {ac: [1, 2, 3, 4, 5], dod: [1, 2, 3, 4]}
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
`groma view <file>` answers which component owns a repository file: it prints the owner's id, kind, title and parent, the relationships that name that exact file, and the command for the owner's complete record (`fileAnswer` in src/plain-world.ts). It leaves out what the owner does. An agent that reaches a file through grep and asks the map about it learns a name, and needs a second command before it knows what the code is for, so it reads the source instead.

In a trial on 2026-11-02, five Claude Code agents (three Haiku 5.5, two Sonnet 5.5) worked real tasks in clones of Backlog.md and groma.md without being told about groma.md. None used a groma.md read command to understand the code; all of them searched with grep. On Backlog.md, `groma view src/board.ts` names `terminal-board  component  Terminal board` and its parent, but not the description the map already holds for it.

The element view (`groma view <id> --plain`) already prints `technology:` and `description:` lines. The file view should give the same facts about the owner, so one call answers both who owns a file and what that part is for.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 `groma view <file>` prints the owner's description and technology when they are set, in the same form the element view uses (`description: ...` and `technology: ...`).
- [x] #2 An owner without a description or technology prints no empty line or placeholder for it.
- [x] #3 The rest of the file view is unchanged: the owner line, its parent, the file's incoming and outgoing relationships, paging, and the closing command for the owner's complete record.
- [x] #4 Tests cover an owner with a description and technology and an owner with neither.
- [x] #5 The inspect guide's row for a source file target mentions the owner's description and technology.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 Acceptance criteria have objective verification evidence.
- [x] #2 Relevant checks pass and changes remain task-scoped.
- [x] #3 Public contracts or documentation are updated when behavior changes.
- [x] #4 Implementation Plan reflects the final approach; correction history and verification are recorded in Implementation Notes.
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
Show the saved owner technology and description in fileAnswer and document them in the file view. TASK-643 requires both optional values. Current file tests cover relationships and the record link only. Compare one file with both values and one with neither to catch missing details or empty labels.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
The file-view case failed against main because neither owner detail appeared. It now shows both values for orders and no labels for stock. All 13 plain view tests and bun run check passed. The file heading, relationships, paging and complete Markdown command still use the same path. The inspect guide and product model describe the new details. The readability check only flagged an unchanged line in the overview.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
A file lookup now shows its owner's technology and description when present. The same saved record still owns both values.
<!-- SECTION:FINAL_SUMMARY:END -->
