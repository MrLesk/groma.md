---
id: TASK-726
title: Keep the project switcher, revision and search separate on the map
status: Done
assignee:
  - '@codex'
created_date: '2026-12-14T00:29:56Z'
updated_date: '2026-12-14T00:50:54Z'
field_updated_at:
  status: '2026-12-14T00:50:54.014Z'
  content: '2026-12-14T00:50:54.014Z'
labels: []
dependencies: []
references:
  - web-page
  - shared-controls
  - map-chrome
  - revision-selector
modified_files:
  - src/viewers/web/atoms/chrome.ts
  - src/viewers/web/page.ts
type: bug
ordinal: 759000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
On the Orbit Cloud superproject, the map repeats the active project name beside the switcher. At 1,000 px the center of the working tree button opens Search instead. The action buttons also cover the revision at 900 px. The overlap recurs just above the compact header breakpoint.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 In a desktop superproject at the supported minimum of 900 px and at wider sizes, the active project stays identifiable and its switcher, revision and search controls can each be used without opening another one.
- [x] #2 Check standalone and embedded maps, opening Search, working tree history and revision comparison. Keep the existing desktop panels, map geometry and navigation.
- [x] #3 Keep the shared header and map-only styles easy to follow. Verify in Chrome, then run the repository checks.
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
1. Measure the map header on Orbit Cloud and check the existing revision and project selection rules.
2. Keep the project name in the switcher and make room for the revision field. Use the existing compact controls where space is tight. Keep the map header styles together.
3. Recheck the controls and open states on desktop and in Backlog, then run the viewer and repository checks.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Reproduced the collision in Chrome on Orbit Cloud. In the 900 px header, one of 11 controls lost its center to a neighboring action. At 1,000 px, Working tree opened the map search. The 768 px embedded header had the same problem. Keeping the switcher as the only project label and shrinking Search first fixed those targets. The first adjustment still shortened the project name while the revision picker was open. Giving the revision field priority to shrink fixed that too.

Checked Chrome at 900, 1,000, 1,081, 1,181, 1,321, 1,401 and 1,561 px. All header targets were reachable. Compared two commits in an isolated Orbit history, searched for order with both short IDs visible, repeated the comparison embedded at 900 px and switched from the workspace to Storefront and back in the running server. The 768 px embedded header also fits. Phone layout below the supported desktop width remains a separate decision. The map panels and camera behavior are unchanged.

All 41 focused tests passed. bun run check passed with 1,000 tests, 67 skipped and zero failures. Code Hygiene reported no findings in the revised lines. The map header now composes the shared header style beside it. The page handles only project markup and labels.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
The project switcher, revision picker and Search each have their own space on desktop superproject maps. The compact switcher shows the active project name and the full label remains available in the menu. Both comparison IDs stay visible when searching at the 900 px desktop minimum.
<!-- SECTION:FINAL_SUMMARY:END -->
