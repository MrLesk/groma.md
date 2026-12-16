---
id: TASK-748
title: Match an empty draft container after its ID changes
status: Done
assignee:
  - '@codex'
created_date: '2026-12-16T09:15:57Z'
updated_date: '2026-12-16T09:29:47Z'
labels: []
dependencies: []
references:
  - src/scan-entrypoints.ts
  - src/scan-reconciler.ts
  - test-bun/scan-entrypoints.test.ts
  - https://github.com/MrLesk/groma.md/issues/170
  - https://github.com/MrLesk/groma.md/issues/212
modified_files:
  - test-bun/scan-entrypoints.test.ts
  - src/scan-entrypoints.ts
  - src/scan-reconciler.ts
type: bug
ordinal: 781000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
When a developer changes a draft container's ID, a scan of the same named execution entry creates a second container and groma accept reports no match for the planned one. The container title, parent and intended responsibility are unchanged. This is a remaining case of #170 and #212 after TASK-696.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 An execution entry reuses the empty draft with the same name under its system even after groma edit --id. The scan keeps its ID, draft status and overview.
- [x] #2 A second entry with the same name still has its own container and the draft counts as matched once.
- [x] #3 The matched draft can be accepted under its edited ID without moving the component to a new boundary.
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
1. Match execution entries to empty draft containers by the stored title within their system. Keep the existing name normalisation, respect already placed entries and claim a draft only once.
2. The product model and TASK-696 require reusing a same-name empty draft. The current two-entry test uses only the automatic ID, so it misses a duplicate and failed acceptance after an ID change. Run the same scan and acceptance flow with an edited ID and with the original ID.
3. Verify the accepted container and owner after a second scan. Run the repository check.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
A draft named Service with the edited ID order-runtime was left empty. The scan created a second Service, reported zero matches and acceptGhost returned unmatched for order-runtime.

The changed-ID case previously reported zero matches. Both IDs now match once and the two entry points still have distinct containers. All 16 placement, scanner root and details tests passed.

In a TypeScript project, a declared service executable matched the draft with ID orders-runtime and kept its overview. After groma accept, a second scan created no records and kept both components inside that container.

With npm 11 and an isolated test home, bun run check passed (29 Node, 1,029 Bun, 67 skipped). Codehygiene flagged no changed lines. The repository scan changed no architecture records.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Execution entry placement now matches an empty draft by its title within the system and reserves it once. The developer's chosen ID, overview and draft status stay intact until acceptance.
<!-- SECTION:FINAL_SUMMARY:END -->
