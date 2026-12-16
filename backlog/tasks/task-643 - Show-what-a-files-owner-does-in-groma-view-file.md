---
id: TASK-643
title: Show what a file's owner does in groma view <file>
status: Done
assignee:
  - '@codex'
created_date: '2026-11-02T16:18:00Z'
updated_date: '2026-12-16T08:20:41Z'
labels: []
dependencies: []
references:
  - src/plain-world.ts
  - test-bun/plain-view.test.ts
  - docs/agent-instructions/inspect.md
  - docs/product-model.md
modified_files:
  - test-bun/plain-view.test.ts
  - src/plain-world.ts
  - docs/agent-instructions/inspect.md
  - docs/product-model.md
type: enhancement
ordinal: 700000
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
1. Include the saved technology and description when showing a source file's owner. Keep the existing parent, exact file connections, page boundaries and final command.
2. The file view tests check connections and navigation but miss absent or invented owner details. Compare the Orders and Stock file headers against their optional metadata in the plain-view fixture (criteria 1, 2 and 4).
3. Update the inspect guide and product model. Check the CLI, run the repository checks and review the changed lines.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
The new test failed on the original file answer because it lacked the technology. In a copy of the plain-view fixture, the CLI showed both saved fields for src/orders.ts and neither for src/stock.ts. Both retained their parent, directed file connections and owner command. All 13 plain view tests passed, including consecutive pages. The inspect guide and product model now describe the optional fields.

The first repository run exposed npm 12's changed pack JSON and a local pre-commit hook that exceeded the export test's time limit. With npm 11 and an isolated test home, bun run check passed (29 Node, 1,029 Bun, 67 skipped). No test limits changed. Codehygiene and git diff --check were clean.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
A source file lookup now shows the owner's technology and description when present. It uses the same saved fields as the element view. The plain view tests and repository checks passed.
<!-- SECTION:FINAL_SUMMARY:END -->
