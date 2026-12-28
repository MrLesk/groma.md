---
id: TASK-781
title: Update only the OKF version field during initialization
status: Done
assignee:
  - '@codex'
created_date: '2026-12-26T19:00:32Z'
updated_date: '2026-12-26T19:05:40Z'
field_updated_at:
  content: '2026-12-26T19:05:40.049Z'
  status: '2026-12-26T19:05:40.049Z'
labels: []
dependencies: []
references:
  - src/groma-filesystem.ts
  - test-bun/bundle-index.test.ts
modified_files:
  - src/groma-filesystem.ts
  - test-bun/bundle-index.test.ts
type: bug
ordinal: 804000
workflow_history:
  - at: '2026-12-26T19:00:34Z'
    status: In Progress
  - at: '2026-12-26T19:05:40Z'
    from: In Progress
    status: Done
    checked: {ac: [1], dod: [1, 2, 3, 4]}
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
An init on an existing project can change text in the description or miss a quoted version in index.md.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The initialization command upgrades the 0.2 version field with either quote style, preserves the other metadata and prose and leaves a current index unchanged when run again.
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
Extend the existing bundle index fixture to include the literal old declaration as user prose. Limit the update to the top-level version in the YAML frontmatter, and check both bundle paths.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Reproduced the wrong replacement with a description quoting the previous version. Both bundle paths preserve the description, upgrade a single-quoted field and remain unchanged on a second init. All 7 focused tests and bun run check passed with 1,096 Bun tests and 68 skips. Reviewed with Code Hygiene. No command or format changes.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Limit the version update to the top-level quoted field in the index frontmatter and keep its quote style.
<!-- SECTION:FINAL_SUMMARY:END -->
