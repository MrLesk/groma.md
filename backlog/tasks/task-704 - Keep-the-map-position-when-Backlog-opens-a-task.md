---
id: TASK-704
title: Keep the map position when Backlog opens a task
status: Done
assignee:
  - '@codex'
created_date: '2026-12-11T23:11:38Z'
updated_date: '2026-12-11T23:19:32Z'
labels: []
dependencies: []
references:
  - src/viewers/web/render.ts
modified_files:
  - src/viewers/web/render.ts
  - docs/viewers/web/index.md
type: bug
ordinal: 738000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Selecting a task in the bottom task list of a map embedded in Backlog zooms to that task and loses the previous view. Opening a Backlog task should leave the map in place.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 When Backlog handles a task, opening and closing it from the task list, component details or a pin preserves the map position and zoom.
- [x] #2 Standalone Groma retains its existing task navigation.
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
1. Check where task selections request camera movement and how Backlog accepts a task.
2. Skip task framing when the host handles it, keep pin and standalone behavior and update the viewer guide.
3. Run Groma checks and compare the camera before and after task navigation in the playground.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Reproduced with STORE-1 in the Orbit Cloud map. Selecting the bottom task list entry changed zoom from 262% to 1393%. With the fix, the list and search kept 262% and the same pin positions on open and close. A component task and a pin both kept 1411% and the Tasks tab. The same task in standalone Groma still opened its own details and zoomed from 100% to 468%.

Updated the embedded viewer guide. bun run check passed with 29 Node tests and 992 Bun tests passing, 67 skipped and no failures. Code hygiene reported no issues in the changed lines.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
When Backlog handles a task, Groma leaves the map in place. Pins still stop motion, and standalone task navigation still focuses the selected work. Verified both viewers and ran bun run check.
<!-- SECTION:FINAL_SUMMARY:END -->
