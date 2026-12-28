---
id: TASK-782
title: Keep a drawn part in place when another draft adds a child
status: Done
assignee:
  - '@codex'
created_date: '2026-12-26T19:17:33Z'
updated_date: '2026-12-26T19:21:54Z'
field_updated_at:
  content: '2026-12-26T19:21:54.186Z'
  status: '2026-12-26T19:21:54.186Z'
labels: []
dependencies: []
references:
  - TASK-766
  - https://github.com/MrLesk/groma.md/pull/289
modified_files:
  - src/sheet/drafts/layer.ts
  - test-bun/sheet-drafts.test.ts
type: bug
ordinal: 805000
workflow_history:
  - at: '2026-12-26T19:17:34Z'
    status: In Progress
  - at: '2026-12-26T19:21:54Z'
    from: In Progress
    status: Done
    checked: {ac: [1, 2], dod: [1, 2, 3, 4]}
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
On a map with two draft pages, an unplaced component can put its parent at the automatic position before the saved position is read. TASK-766 requires a drawn part to stay where it was put after reloading.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 A container with a saved position keeps that position when another draft adds a component without coordinates, whichever page is read first.
- [x] #2 The new part stays inside its parent, with existing map placement, drawing and acceptance checks passing.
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
Reproduce the two draft orders on a map with a built container and a new component. Bring in the parent and its saved position together. Check the resulting rectangles and run the map and repository checks.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Reproduced Api at [2, 19] instead of [118, 18] when a second page added Pricing. Both orders now keep [118, 18], the component inside its container and no overlaps. All 20 focused drawing and map tests passed. bun run check passed with 26 Node and 1,102 Bun tests and 68 skips. Split a long condition after Code Hygiene, then repeated lint, type checking and the 20 tests. No file format or public command changes.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
A draft with a child of a placed surface now reaches the layout together with the draft that positioned it. Drafts on unrelated surfaces retain automatic placement.
<!-- SECTION:FINAL_SUMMARY:END -->
