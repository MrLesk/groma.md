---
id: TASK-719
title: Keep overlapping task pins individually selectable on the web map
status: Done
assignee:
  - '@codex'
created_date: '2026-12-13T22:45:45Z'
updated_date: '2026-12-13T23:12:57Z'
field_updated_at:
  status: '2026-12-13T23:12:57.307Z'
  content: '2026-12-13T23:12:57.307Z'
labels: []
dependencies: []
references:
  - web-work-pins
  - src/viewers/web/work/pins.ts
modified_files:
  - src/viewers/web/work/pins.ts
  - src/viewers/web/chrome/shell.ts
  - src/viewers/web/chrome/frame.ts
  - src/viewers/web/render.ts
  - src/viewers/web/work/pin-layout.ts
  - test-bun/work-pins.test.ts
  - groma/systems/groma-md/containers/browser-map/components/web-work-pins.md
type: bug
ordinal: 752000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
On the Orbit map, clicking the center of the STORE-1 label opens STORE-4 in standalone Groma and in Backlog. The Groma project has the same problem across adjacent elements at Fit. A task label and its badge must identify the same task.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 At Fit and after zooming, the center of each visible badge and label selects its own task, including tasks sharing an element or on neighboring elements. Verify the Orbit and Groma maps.
- [x] #2 Keep the feet on their original elements, the current zoom and the existing status, tag, motion and task selection behavior. Panning alone should not recalculate relative placement.
- [x] #3 Verify both viewers and task-bar centering, including status changes and the existing map projections. Run the repository checks.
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
1. Reproduce in Chrome on Orbit, standalone and embedded, and on Groma itself. At Fit a label or badge center can belong to a neighbor. Existing pin tests cover associations, status and owners but miss screen-space collisions. Check the actual clickable areas in Chrome at changing scale. If a distinct layout calculation is needed, cover it with the minimum two neighboring pins and a shared anchor.
2. Separate overlapping heads while leaving anchors and camera behavior unchanged. Reuse label measurements until content changes. Keep placement deterministic as visibility or zoom changes.
3. Check Fit, zoom, panning, status, selection, tag dimming and the other projections, then run bun run check and review the changed lines.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
With the reader and hierarchy open at 1280 × 720, the center of STORE-1 originally opened STORE-4. Only 14/20 Orbit targets and 14/38 Groma targets matched their tasks at Fit. Spacing only tasks that share an element did not resolve neighboring labels. The final placement uses measured badge and label dimensions, leaves room for controls and keeps the anchor and camera logic separate. Panning moves the layer as a whole. Each head keeps its measurements until its label or draft state changes.
Verified in Chrome with both maps in Iso, 2D and Layers. All 174 badge and label centers hit the right task. Also checked zoom, status, tag focus, task bar centering and the original STORE-1 selection in both standalone Groma and Backlog. The map's saved owner covers the new layout file. The focused six pin tests, code hygiene and bun run check passed (29 Node, 999 Bun, 67 skipped). No new CLI or data contract.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Task labels now open their own task even on crowded maps. Groma separates neighboring badges and labels in screen space while the feet stay on their original elements. The same layout runs inside Backlog.
<!-- SECTION:FINAL_SUMMARY:END -->
