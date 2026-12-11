---
id: TASK-705
title: Preserve map zoom when refreshing Backlog
status: Done
assignee:
  - '@codex'
created_date: '2026-12-11T23:42:20Z'
updated_date: '2026-12-11T23:47:40Z'
labels: []
dependencies: []
references:
  - src/viewers/web/embedding.ts
  - src/viewers/web/render.ts
modified_files:
  - test-bun/web-embedding.test.ts
  - src/viewers/web/embedding.ts
  - src/viewers/web/render.ts
  - docs/viewers/web/index.md
type: bug
ordinal: 739000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Refreshing a Backlog architecture page reopens the linked component at its default zoom. A person who has zoomed out to see surrounding components loses their place.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Refreshing the same Backlog map in the same tab keeps the displayed zoom and map position, including when a component link is open.
- [x] #2 A fresh link still frames the requested component and standalone Groma keeps its current behavior.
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
1. Reproduce the reported reset on the combined map. Refresh took the linked view from 1411% to 2205% and moved the task pins.
2. Save the current camera for a refresh of the same Backlog map in this tab. Restore it before the first paint instead of applying the opening focus. Keep new links and standalone Groma unchanged.
3. The embedding tests cover messages but miss reloads. Extend them with a page hide and reload to catch a lost camera or stale zoom applied to fresh navigation. Check the real link, pin positions and task flow in the browser, then run bun run check.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
The embedding regression test first returned the default camera. It now restores the adjusted position and zoom and leaves a new visit or a different component alone. The parent page saves once as it leaves. Groma consumes that tab-local snapshot only on a matching Backlog reload.

Verified the Orbit Cloud link in a browser. Two consecutive refreshes kept 1411%, then a changed zoom of 1764% survived refresh with STORE-1 open. A fresh tab opened at the original 2205%. On the shared preview, 1129%, Fit (100%), 156% and 195% kept the same zoom readout and task pin positions through reload. Standalone Groma still framed the linked component at 2108% after a reload.

Updated the embedded viewer guide. bun run check passed with 29 Node and 993 Bun tests passing, 67 skipped and no failures. The changed TypeScript files passed the code hygiene review.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
The embedded map restores the zoom and position from the last view when the same Backlog page refreshes in this tab. The URL stays unchanged. Fresh links and standalone Groma still frame the requested element. Verified repeated reloads, task navigation and a fresh tab in the browser, plus the full repository check.
<!-- SECTION:FINAL_SUMMARY:END -->
