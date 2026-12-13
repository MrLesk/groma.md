---
id: TASK-720
title: Keep the task bar usable between open map panels
status: Done
assignee:
  - '@codex'
created_date: '2026-12-13T23:18:38Z'
updated_date: '2026-12-13T23:30:28Z'
field_updated_at:
  status: '2026-12-13T23:30:28.948Z'
  content: '2026-12-13T23:30:28.948Z'
labels: []
dependencies: []
references:
  - task-island
  - src/viewers/web/work/island.ts
modified_files:
  - src/viewers/web/work/island.ts
type: bug
ordinal: 753000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
On Orbit at 1280 × 720, with both panels open, the status switches take all the space from the task strip. Selecting one of its chips can reach a different control. The fold button also has no accessible name.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 When both panels are open, the expanded task bar gives the chips space and leaves its existing filters, task switch and fold control reachable. Keep the compact row when it fits.
- [x] #2 Identify the expand and collapse button for keyboard and assistive technology users. Verify selecting a chip works in the map and inside Backlog.
- [x] #3 Check the existing status and centering behavior and run the repository checks.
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
1. Reproduce the zero-width strip with Orbit in Chrome. Check how the existing bar measures its content and how the selection follows a chip.
2. Keep the same actions. Reflow status switches and chips when they compete for the same space and name the fold control.
3. Check both panels, narrower and wider views, keyboard and pointer selection, then run bun run check and review the changed lines.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
In Chrome at 1280 × 720 with both panels open, the task strip went from 0 to 415 pixels wide. Also inspected widths of 1050, 1440 and 1680. Tested CHK-1 in Groma and in Backlog, reached CHK-3 by keyboard and toggled Done from 10 to 15 chips. Verified folding, selection and the one-row layout where it fits. The filters and chips now wrap inside the bar while the fold control remains reachable. The full check passed with 29 Node and 999 Bun tests, 67 skipped. Code Hygiene reported no findings in the changed lines.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Keep task chips reachable beside open panels. Put status filters and chips on separate rows when needed and name the expand and collapse button.
<!-- SECTION:FINAL_SUMMARY:END -->
