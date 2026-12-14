---
id: TASK-728
title: Make the standalone and embedded maps usable on phones
status: Done
assignee:
  - '@codex'
created_date: '2026-12-14T20:23:40Z'
updated_date: '2026-12-14T20:57:09Z'
field_updated_at:
  status: '2026-12-14T20:57:09.395Z'
  content: '2026-12-14T20:57:09.395Z'
labels: []
dependencies: []
references:
  - web-page
  - map-chrome
  - src/viewers/web/page.ts
  - browser-session
  - shared-controls
  - tag-focus
modified_files:
  - test-bun/web-selection-camera.test.ts
  - src/viewers/web/atoms/chrome.ts
  - src/viewers/web/chrome/frame.ts
  - src/viewers/web/chrome/shell.ts
  - src/viewers/web/render.ts
  - src/viewers/web/page.ts
  - src/viewers/web/chrome/map-view.ts
  - src/viewers/web/tags/tag-focus.ts
  - src/viewers/web/revision/view.ts
  - docs/viewers/web/index.md
type: feature
ordinal: 761000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Below 900 pixels the desktop controls can run off the screen and open panels cover each other. The approved mobile behavior replaces the previous desktop minimum below this width.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Standalone and embedded map controls remain reachable below 900 CSS pixels without scrolling the whole page sideways.
- [x] #2 Opening one panel on a narrow map closes the other, including when switching between navigation and item details.
- [x] #3 Desktop maps retain their current layout and panel behavior from 900 pixels upward.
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
1. Trace toolbar, panel, viewport and embed behavior at narrow widths.
2. Use responsive layout and a single panel at a time below 900 pixels, preserving desktop behavior.
3. Verify user flows at phone, boundary and desktop widths in Chrome and run the viewer checks.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
On a short landscape map the filters now share the toolbar row. Chrome also showed a clipped keyboard shortcut when closing search, and space reserved for an unavailable Expand control on phones. Rechecked the map controls and detail layout after correcting these.

AC 1 and 2. Chrome on Orbit Cloud showed all map controls at 320 by 590, 390 by 760, 667 by 350, 768 by 584 and 899 by 670. Checked the hierarchy, search, project picker, tags, task bar, direct component link and both task readers. The embedded reader returned to the component's Tasks tab and a reload restored the same zoom. The initial narrow camera regression reproduced a negative fit scale. The focused camera tests pass with a full-width map behind the panels.
AC 3. At 900 pixels both desktop panels can open and the selected desktop hierarchy state survives a trip below the breakpoint. Documented the breakpoint and panel rules. bun run check passed with 1,001 tests passing and 67 skipped. Code Hygiene reported no findings on changed lines. A source scan in a clean checkout produced no changes to the saved architecture.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Adapted the map to phones and tablets in the standalone viewer and the Backlog frame. Narrow maps show a single navigation or details panel at a time. Verified the responsive controls, task links and desktop transition in Chrome and ran the full local checks.
<!-- SECTION:FINAL_SUMMARY:END -->
