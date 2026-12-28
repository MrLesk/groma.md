---
id: TASK-714
title: Dim unrelated architecture without changing the hierarchy or camera
status: Done
assignee:
  - '@codex'
created_date: '2026-12-13T10:42:40Z'
updated_date: '2026-12-13T12:09:11Z'
field_updated_at:
  status: '2026-12-13T12:09:11.387Z'
  content: '2026-12-13T12:09:11.387Z'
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
A reader using Tags on a crowded web map wants matching architecture to stand out while retaining all surrounding context, the current selection and the same view.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Tag previews, inclusions and exclusions dim unrelated architecture, connections and task pins in place. All surrounding items remain visible. There is no hide mode or additional setting.
- [x] #2 The hierarchy, its flow list, counts, selection, zoom, framing and normal Fit behavior are independent of tag focus. Clearing tags removes the dimming without moving the map.
- [x] #3 Verify the live map and the Backlog embedding, update the tag guidance and leave the existing tag matching and explicit export filters intact.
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
1. Check the original tag rendering and the prior visibility change against the confirmed behavior.
2. Restore dimming, remove tag-based framing and keep navigation independent of tag state. Update the web and agent guidance.
3. Existing tests cover tag matching, URL state and exports. Verify the visible map, camera and hierarchy in a browser before and after the correction, including the embedded map. Run the full repository check and review.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Before the change a tag matching five components still left all 300 visible. The first map change left the hierarchy and an unrelated inspector open. Applying the same selection to navigation fixed both. An edited title survived the same filter change.

Chromium with a compiled build and a temporary copy of large-world showed 5 of 300 components, 1 of 40 groups, 7 of 572 connections, two parent surfaces and 1 of 2 work pins. Exclusion and a filtered export each kept 295 components, 39 groups and 560 connections. Verified preview, any/all, exclusion priority, no matches, links, reload, Fit, clearing, Iso, 2D and Layers. Cleared filters restored the map.

bun run check passed with 29 Node and 996 Bun tests passing, 67 Bun tests skipped, and existing lint warnings outside these changes. Verified the shipped describe guide and the changed documentation link. Reviewed the modified lines with codehygiene.

Correction to the earlier implementation. Alex chose a single dimming behavior with all surrounding context visible, no hierarchy changes and no automatic camera changes. The earlier visibility criteria and results above describe the superseded version.

Before correction, selecting analytics in the embedded map removed 17 of 19 map items and nine of ten task pins, closed the selected component and changed the zoom from 125% to 960%. After correction the same interaction preserved all 19 items, 19 connections, ten pins, selection, hierarchy, position and 125% zoom. Unrelated elements, routes and pins dimmed. Also verified preview, exclusion, clearing, normal Fit and unsaved editor text in the playground.

Chromium with a compiled build on a large-world copy retained all 300 components, 40 groups and 572 connections with five components and seven connections highlighted. Tagged links preserved the default camera and full hierarchy in Iso, 2D and Layers. Verified any, all, exclusions, no matches and clearing. The explicit filtered export retained 295 components, 39 groups and 560 connections as before. Checked the shipped describe guide.

bun run check passed with 29 Node and 996 Bun tests passing, 67 skipped. Two lint warnings and two informational findings were in unchanged files. Reviewed the six changed source files with codehygiene and verified the corrected scope against the map and viewer documentation.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
The web map now uses tag focus only for emphasis. Matching architecture stands out and everything else stays visible in place. The hierarchy, selection, camera, Fit and explicit filtered exports keep their regular behavior. Verified standalone and embedded maps in Chromium and ran the full repository check.
<!-- SECTION:FINAL_SUMMARY:END -->
