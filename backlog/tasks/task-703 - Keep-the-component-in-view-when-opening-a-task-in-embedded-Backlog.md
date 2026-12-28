---
id: TASK-703
title: Keep the component in view when opening a task in embedded Backlog
status: Done
assignee:
  - '@codex'
created_date: '2026-12-11T22:45:17Z'
updated_date: '2026-12-11T22:55:18Z'
labels: []
dependencies: []
references:
  - src/viewers/web/render.ts
modified_files:
  - src/viewers/web/render.ts
  - src/viewers/web/chrome/shell.ts
  - docs/viewers/web/index.md
type: bug
ordinal: 737000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Selecting STORE-1 from Saved Wishlist Drawer moves the map to fit all touched components. The detail panel covers the selected pin and STORE-4 appears in view.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 A click in an embedded component Tasks tab opens the correct Backlog task without moving the map.
- [x] #2 The embedded task fits the Groma details area and standalone task selection still works.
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
1. Treat a component task row as an in-place selection in the embedded map. Keep standalone navigation and focus from search or the task bar.
2. Keep the component selected behind the hosted task so it can return to the same tab. Respect the space occupied by the host.
3. Existing bridge tests check task identity, not camera movement. In the browser compare the same pin and component positions before opening STORE-1 and after closing it. Verify the standalone reader and run repository checks.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Reproduced on Orbit Cloud. A component row fit every touched element and moved the STORE-1 pin from x=368 to x=778. The task was correct, but the wider panel covered the pin. The embedded row now holds the camera. The selected component remains mounted while Backlog uses the details dock.

Browser checks on the root and nested maps kept the STORE-1 pin at the same coordinates before and after the click and after Close or Escape. A standalone map still opened the Groma task reader. Updated the Web viewer guide. bun run check passed with 29 Node and 992 Bun tests passing, 67 skipped. Code hygiene reported no findings on the changed lines.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Keep the camera and the component Tasks tab in place while Backlog shows the selected task. Verified the embedded and standalone flows in a browser and ran the repository checks.
<!-- SECTION:FINAL_SUMMARY:END -->
