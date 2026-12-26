---
id: TASK-645
title: Say none recorded for missing relationships in plain views
status: Done
assignee:
  - '@codex'
created_date: '2026-11-02T16:18:00Z'
updated_date: '2026-12-16T08:23:03Z'
labels: []
dependencies: []
references:
  - src/plain-world.ts
  - src/plain-overview.ts
  - test-bun/plain-view.test.ts
  - docs/agent-instructions/inspect.md
modified_files:
  - test-bun/plain-view.test.ts
  - src/plain-overview.ts
  - src/plain-world.ts
  - docs/agent-instructions/inspect.md
type: enhancement
ordinal: 702000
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
1. Give relationship sections their own empty message in the existing plain renderer. Keep empty sections out of the item count and preserve all page anchors.
2. The file test checks the owner command but misses a false claim that no dependencies exist. Extend it to check both empty directions and the zero count (criteria 1, 3 and 4). Use the existing page reassembly tests for ordering.
3. Explain what an empty relationship list means in the inspect guide. Check the plain views, run the repository checks and review the changed lines.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
The extended file test found zero qualified empty messages before the fix. Both directions now say “none recorded” while counting zero items. In copies of the source-view and plain-view fixtures, the CLI also showed the qualified message in the overview and on the final page of an element. Children and Flows still said “none”. The existing consecutive-page tests passed. The inspect guide explains the limit of the recorded evidence.

All 12 plain view tests passed. With npm 11 and a clean test home, bun run check passed (29 Node, 1,028 Bun, 67 skipped). Codehygiene and git diff --check were clean.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Empty relationship lists now report what the map records. Other lists, counts and pagination retain their behaviour. Verified in the CLI and the repository checks.
<!-- SECTION:FINAL_SUMMARY:END -->
