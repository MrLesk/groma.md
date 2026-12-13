---
id: TASK-714
title: Show only the selected architecture when filtering the map by tags
status: Done
assignee:
  - '@codex'
created_date: '2026-12-13T10:42:40Z'
updated_date: '2026-12-13T11:01:58Z'
field_updated_at:
  status: '2026-12-13T11:01:58.114Z'
  content: '2026-12-13T11:01:58.114Z'
labels: []
dependencies: []
references:
  - https://github.com/MrLesk/groma.md/issues/257
  - src/viewers/web/tags/tag-focus.ts
  - src/viewers/web/iso/painting/map.ts
modified_files:
  - src/viewers/web/iso/painting/style.ts
  - src/viewers/web/iso/painting/map.ts
  - src/viewers/web/work/pins.ts
  - src/viewers/web/tags/tag-focus.ts
  - src/tag-selection.ts
  - src/viewers/web/flow/list.ts
  - src/viewers/web/flow/row.ts
  - src/viewers/web/organisms/hierarchy.ts
  - src/viewers/web/render.ts
  - docs/component-markdown.md
  - docs/viewers/web/index.md
  - docs/agent-instructions/describe.md
ordinal: 748000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
On a crowded web map, dimmed groups and lines still obscure the work the reader wants to see. Tag filters should let readers isolate the relevant parts directly.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Included and excluded tags hide unrelated map elements, groups and connections in Iso and 2D while retaining parent context and links between visible endpoints.
- [x] #2 Clearing tags restores the full map without changing stored architecture. Existing match modes, previews, links and exports remain usable.
- [x] #3 Verify the live map on a crowded example and update guidance on tag filtering.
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
1. Reproduce the problem with tagged groups in the large world fixture and inspect the existing tag selection model.
2. Apply that selection to the painted map, pins, hierarchy, flows and Fit. Keep the layout, stored files, filter controls, links and export rules. Preserve unsaved edits when the selection changes.
3. Exercise the compiled viewer and exports and update the guidance. Run the full repository check and review the diff.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Before the change a tag matching five components still left all 300 visible. The first map change left the hierarchy and an unrelated inspector open. Applying the same selection to navigation fixed both. An edited title survived the same filter change.

Chromium with a compiled build and a temporary copy of large-world showed 5 of 300 components, 1 of 40 groups, 7 of 572 connections, two parent surfaces and 1 of 2 work pins. Exclusion and a filtered export each kept 295 components, 39 groups and 560 connections. Verified preview, any/all, exclusion priority, no matches, links, reload, Fit, clearing, Iso, 2D and Layers. Cleared filters restored the map.

bun run check passed with 29 Node and 996 Bun tests passing, 67 Bun tests skipped, and existing lint warnings outside these changes. Verified the shipped describe guide and the changed documentation link. Reviewed the modified lines with codehygiene.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
The existing tag filters now hide unrelated architecture and connections. Matching components stay in place with their parents. Navigation and Fit follow the applied filters, while a preview only changes the map and its pins. Verified with the compiled viewer and the full repository check.
<!-- SECTION:FINAL_SUMMARY:END -->
