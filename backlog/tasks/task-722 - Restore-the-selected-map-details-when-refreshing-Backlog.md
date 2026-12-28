---
id: TASK-722
title: Restore the selected map details when refreshing Backlog
status: Done
assignee:
  - '@codex'
created_date: '2026-12-13T23:33:43Z'
updated_date: '2026-12-13T23:44:52Z'
field_updated_at:
  status: '2026-12-13T23:44:52.668Z'
  content: '2026-12-13T23:44:52.668Z'
labels: []
dependencies: []
references:
  - browser-session
  - src/viewers/web/embedding.ts
  - src/viewers/web/render.ts
modified_files:
  - test-bun/web-embedding.test.ts
  - src/viewers/web/embedding.ts
  - src/viewers/web/render.ts
type: bug
ordinal: 755000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Searching for Saved Wishlist Drawer on Orbit’s embedded map keeps the Backlog page at /architecture. After refresh the camera still points at Storefront, but the panel opens Analytics Pipeline. Keep the saved view and camera together on a reload of this Backlog page.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 On refresh of the same Backlog map, the component and details tab last selected inside it match the restored position and zoom.
- [x] #2 Keep new navigation, different map paths, explicit links and standalone Groma independent. Do not change the Backlog address.
- [x] #3 Extend the reload test and check the map in Chrome and the repository checks.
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
1. Reproduce the mismatch on a search result and check how Groma records its view and Backlog records its current page.
2. Keep the embedded map query with the camera. Use the existing view parser before the initial paint, under the same checks for a reload, page, map and tab.
3. Exercise the reload and fresh-navigation tests, then verify the search, zoom, task and fresh-link paths in Chrome and run the repository checks.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
The regression first restored orders instead of wishlist and its Tasks tab. The map now saves its own query alongside the camera, and startup uses the normal URL parser on a matching Backlog reload. The same test checks fresh visits, different components and different map paths. In Chrome on Orbit I searched for Saved Wishlist Drawer, opened Tasks and changed zoom to 1689%. The same panel, task and zoom survived reload, opening STORE-1, another reload and closing the task. Following a new explicit link opened What it does at the default 2112%. Backlog’s URL stayed unchanged during the search. All four embedding tests and the full check passed with 29 Node and 999 Bun tests, 67 skipped. Code Hygiene reported no findings.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Restore the selected architecture and its details along with the camera when refreshing the same embedded page. Fresh links still open their requested view.
<!-- SECTION:FINAL_SUMMARY:END -->
