---
id: TASK-747
title: Keep curated owners on Git renames in tracked subprojects
status: Done
assignee:
  - '@codex'
created_date: '2026-12-16T09:15:55Z'
updated_date: '2026-12-16T09:29:20Z'
labels: []
dependencies: []
references:
  - src/history/file-renames.ts
  - test-bun/reconcile-drift.test.ts
  - https://github.com/MrLesk/groma.md/issues/128
modified_files:
  - test-bun/reconcile-drift.test.ts
  - src/history/file-renames.ts
type: bug
ordinal: 780000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
A mounted project can be a tracked folder in the parent checkout. Scanning it after a confirmed git mv creates a second component and empties the original, losing the link between the file and its curated description. This is the tracked-folder case of #128 and TASK-698.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 A staged rename inside a project tracked by its parent checkout keeps the existing component and updates both ends of authored relationships where the moved path occurs.
- [x] #2 A committed rename in the same project keeps component identity, the original flow and project-relative paths without creating another component.
- [x] #3 The original standalone checkout case still passes.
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
1. Resolve confirmed moves against the Git checkout that contains the project. Keep Git paths relative to the selected folder so the existing one-to-one matching rule can reuse the owner.
2. TASK-698 and the Markdown contract require confirmed staged and committed moves to keep curated ownership and relationships. Run the existing scan, move and flow test at both a checkout root and a tracked subdirectory. It currently covers only a standalone repository and misses a duplicate component after a move.
3. Check the resulting map and run bun run check.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Git reported R100 for services/api/src/orders.ts moving to src/checkout.ts inside the same project. The scan created a second component and left the original owner with no code.

The new tracked-folder case created a duplicate before the fix. Both layouts now keep the original IDs, flow steps, curated prose, tags and both directed relationships through staged and committed moves. All 13 reconciliation and workspace tests passed.

A separate CLI run in a TypeScript project tracked by its parent kept the same owner, description and incoming link after one staged rename and a second committed rename. Both scans created zero components and groma lint reported no drift.

With npm 11 and an isolated test home, bun run check passed (29 Node, 1,029 Bun, 67 skipped). Codehygiene flagged no changed lines. The repository scan changed no architecture records.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
A scan now asks Git for paths relative to the selected project. A project tracked by its parent checkout follows confirmed renames under the same rules as a standalone checkout.
<!-- SECTION:FINAL_SUMMARY:END -->
