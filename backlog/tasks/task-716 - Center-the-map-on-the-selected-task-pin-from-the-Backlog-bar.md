---
id: TASK-716
title: Center the map on the selected task pin from the Backlog bar
status: Done
assignee:
  - '@codex'
created_date: '2026-12-13T18:26:34Z'
updated_date: '2026-12-13T18:32:02Z'
field_updated_at:
  status: '2026-12-13T18:32:02.055Z'
  content: '2026-12-13T18:32:02.055Z'
labels: []
dependencies: []
references:
  - src/viewers/web/render.ts
  - src/viewers/web/work/island.ts
  - src/viewers/web/work/pins.ts
  - src/viewers/web/chrome/frame.ts
modified_files:
  - src/viewers/web/work/island.ts
  - src/viewers/web/chrome/frame.ts
  - src/viewers/web/work/pins.ts
  - src/viewers/web/render.ts
  - docs/viewers/web/index.md
type: enhancement
ordinal: 749000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Selecting a task from the bottom bar on a large map opens the task, but Backlog leaves its marker wherever it was. In standalone Groma the map fits every active task and route together. The person following a task needs to find its own badge.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Choosing a task from the bottom bar centers its visible badge between the map controls and the details pane in Backlog and standalone Groma, preserving zoom.
- [x] #2 The clicked chip targets its own pin even when badges share an element or other tasks are active. It still opens the correct task.
- [x] #3 Opening a task from an embedded component and closing the task panel keep the camera in place. Direct map clicks and task filters keep their current behavior.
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
1. Route bottom-bar selections with the exact pin key and keep map clicks, component selections and deselection separate.
2. Center the badge in the space between the hierarchy, task dock, header and bar using the current zoom and existing camera motion. Document the gesture.
3. The user wants to find a pin when picking a task from the bar. The camera test covers fitting touched routes but misses a stationary, wrong or offset badge. Verify the actual rendered geometry in the browser, including adjacent pins, both readers, zoom, closing and the component Tasks tab. Run bun run check.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Before the change, choosing STORE-1 opened the right Backlog record, but its badge did not move from (673,342). The combined map showed 100% zoom with the hierarchy collapsed.

The browser check failed on the original map. The selected badge stayed 145 pixels above the center. With the change on Orbit Cloud, STORE-1 moved to (647,487) at 244% zoom. Both STORE-3 and STORE-3.1 reached that point independently. Verified Iso, 2D and Layers, keyboard selection, closing the task, an initially closed details pane and the component Tasks tab in Backlog. Verified multiple highlights and deselection in the standalone viewer and animated panning in WebKit. The full check passed with 29 Node and 996 Bun tests passing, 67 skipped. Code hygiene reported no findings in the changed lines.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
The Backlog task bar now centers the selected pin in the visible area without changing the map scale. The exact badge identifies the target even when several pins share an element. Preserved direct clicks, embedded component navigation and closing behavior. Updated the web viewer guide and verified the camera and readers in Chromium and WebKit.
<!-- SECTION:FINAL_SUMMARY:END -->
