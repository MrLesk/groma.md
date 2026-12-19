---
id: TASK-756
title: Keep route spacing clear of neighboring components
status: Done
assignee:
  - '@codex'
created_date: '2026-12-19T00:09:25Z'
updated_date: '2026-12-19T00:16:59Z'
field_updated_at:
  content: '2026-12-19T00:16:59.593Z'
  status: '2026-12-19T00:16:59.593Z'
labels: []
dependencies: []
references:
  - https://github.com/MrLesk/groma.md/issues/269
  - src/sheet/route/nudge.ts
  - src/sheet/route/graph.ts
modified_files:
  - test-bun/sheet-route-space.test.ts
  - src/sheet/route/space.ts
  - src/sheet/route/nudge.ts
  - src/sheet/route/graph.ts
priority: high
type: bug
ordinal: 789000
workflow_history:
  - at: '2026-12-19T00:09:26Z'
    status: In Progress
  - at: '2026-12-19T00:16:59Z'
    from: In Progress
    status: Done
    checked: {ac: [1, 2], dod: [1, 2, 3, 4]}
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
A valid extra connection on a dense map makes the shared layout fail. The initial paths are clear. A later spacing pass moves an unrelated connector into a component and stops the web, terminal and export views from opening.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The reported map opens with all 269 relationships in the web, terminal and export paths.
- [x] #2 A small regression case verifies that spacing keeps paths clear without weakening the final crossing and shared-path checks.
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
1. Reproduce #269 in the shared sheet. Existing examples check spacing after routing. They miss the wide middle of a channel whose two ends have different narrow sides. A small layout with real ports must not admit more lanes there than the full straight stretch permits.
2. Limit path selection by the available room along the line, using the same clearance as the spacing pass. Keep the final safety tests.
3. Run focused and repository checks and open all original relationships in the web, terminal and export views.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
The 269-relationship report reproduced in all three views. The initial paths were clear, but 13 routes entered the same span with space for 11. The middle edge advertised room for 389. The final spacing pass pushed another route through an obstacle.

Verified the six-building layout failed the bound before the change and passed afterward. The original issue snapshot opened in Chrome (including navigation from TextAssetManager to ParserCommands), in a 132x36 terminal with 167 elements, and in the export with 269 routes. All 28 focused tests passed. bun run check passed with 29 Node and 1,034 Bun cases. 68 environment-dependent tests skipped. No public format or interface changed.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
The router now measures the usable width of the whole straight line as well as each edge. Path selection uses the same clearance as final spacing so crowded bundles find another path before drawing. The crossing and overlap checks remain in force.
<!-- SECTION:FINAL_SUMMARY:END -->
