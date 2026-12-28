---
id: TASK-645
title: Say none recorded for missing relationships in plain views
status: Done
assignee:
  - '@codex'
created_date: '2026-11-02T16:18:00Z'
updated_date: '2026-12-28T19:56:15Z'
field_updated_at:
  status: '2026-12-28T19:56:15.608Z'
  assignee: '2026-12-28T19:50:54.336Z'
  content: '2026-12-28T19:56:15.608Z'
labels: []
dependencies: []
references:
  - src-core
  - src/plain-world.ts
  - docs/agent-instructions/inspect.md
  - src/plain-overview.ts
  - https://github.com/MrLesk/groma.md/pull/262
modified_files:
  - test-bun/plain-view.test.ts
  - src/plain-overview.ts
  - src/plain-world.ts
  - docs/agent-instructions/inspect.md
type: enhancement
ordinal: 702000
workflow_history:
  - at: '2026-12-28T19:50:54Z'
    from: To Do
    status: In Progress
  - at: '2026-12-28T19:56:15Z'
    from: In Progress
    status: Done
    checked: {ac: [1, 2, 3, 4, 5], dod: [1, 2, 3, 4]}
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Plain views print `none` under a relationship heading when the map stores no relationship there (`plainBlock` in src/plain-world.ts). groma.md stores only authored rows, named callbacks and HTTP calls with a certain endpoint match, not every call, so `none` states something the map cannot know. In a trial on 2026-11-02, five Claude Code agents (three Haiku 5.5, two Sonnet 5.5) worked real tasks in clones of Backlog.md and groma.md, with prompts that never named groma.md. On Backlog.md, `groma view src/board.ts` printed `none` for incoming relationships, although src/ui/board.ts, src/ui/unified-view.ts and src/readme.ts import that file. In an earlier review on 2026-10-08, coding agents said they read `none` as "nothing depends on this", and that one wrong `none` costs the map their trust for the rest of the session.

This task changes only that wording. The other gaps in TASK-573 (undescribed elements, derived rows, coverage and the first-scan note in `groma view`) stay there.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Every plain view prints `none recorded` where it printed `none` under a relationship heading: Relationships, Incoming relationships and Outgoing relationships.
- [x] #2 Other empty sections, such as Children, Flows and Items, keep printing `none`.
- [x] #3 Paging is unchanged: an empty relationship section still prints on the page that holds the item after it.
- [x] #4 Tests that expected `none` under a relationship heading expect `none recorded`, and a test covers a source file with no recorded relationships.
- [x] #5 The inspect guide says that `none recorded` means the map stores no such relationship, not that the code has none.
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
Pass the empty label from the shared relationship section through pagination. TASK-645 requires evidence wording on relationship sections only. Extend the existing file case, which checks the link but misses misleading empty rows, and verify both directions and a count of zero. Check the existing page reassembly tests and update the inspect guide.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Before the change both empty file relationship blocks printed only ‘none’. The regression test now sees ‘none recorded’ twice and counts zero items. The overview, group, element and file paths all use the same relationship section. Other sections retain their default and the paging calculation is unchanged. All 12 plain view tests and bun run check passed. The readability check flagged one unchanged overview line.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Empty relationship sections state what the map records. Empty sections still occupy no item in the page.
<!-- SECTION:FINAL_SUMMARY:END -->
