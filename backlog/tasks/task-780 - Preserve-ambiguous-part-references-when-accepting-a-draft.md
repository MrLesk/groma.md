---
id: TASK-780
title: Preserve ambiguous part references when accepting a draft
status: Done
assignee:
  - '@codex'
created_date: '2026-12-26T19:00:10Z'
updated_date: '2026-12-26T19:05:39Z'
field_updated_at:
  content: '2026-12-26T19:05:39.686Z'
  status: '2026-12-26T19:05:39.686Z'
labels: []
dependencies: []
references:
  - src/drafts/write-page.ts
  - src/drafts/names.ts
modified_files:
  - src/drafts/write-page.ts
  - test-bun/draft-pages.test.ts
type: bug
ordinal: 804000
workflow_history:
  - at: '2026-12-26T19:00:11Z'
    status: In Progress
  - at: '2026-12-26T19:05:39Z'
    from: In Progress
    status: Done
    checked: {ac: [1], dod: [1, 2, 3, 4]}
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The release audit found that accepting one of two parts called Pay can turn the ID of the other into an ambiguous reference.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 After accepting one of two equally named parts the other remains the intended target and its approved draft can still be read and used.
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
Reproduce the approved page from the audit in a temporary project. Make the page writer check the same set of names as the reader before shortening a connection target. Reopen the plan and run the draft and full checks.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Reproduced the ambiguous Pay reference. After accepting the first Pay, the approved page now loads, still points to other-pay and accepts the second part. All 13 page tests passed. bun run check passed with 1,095 Bun tests and 68 skips. Reviewed with Code Hygiene. No command or format changes.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
The writer checks built parts as well as planned ones before shortening an explicit target ID to a bold name.
<!-- SECTION:FINAL_SUMMARY:END -->
