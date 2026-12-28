---
id: TASK-747
title: Preserve Git renames in nested Groma projects
status: Done
assignee:
  - '@codex'
created_date: '2026-12-16T20:27:37Z'
updated_date: '2026-12-16T20:32:56Z'
field_updated_at:
  content: '2026-12-16T20:32:56.447Z'
  status: '2026-12-16T20:32:56.447Z'
labels: []
dependencies: []
references:
  - src/history/file-renames.ts
  - https://github.com/MrLesk/groma.md/pull/265
modified_files:
  - test-bun/reconcile-drift.test.ts
  - src/history/file-renames.ts
priority: high
type: bug
ordinal: 780000
workflow_history:
  - at: '2026-12-16T20:27:38Z'
    status: In Progress
  - at: '2026-12-16T20:32:56Z'
    from: In Progress
    status: Done
    checked: {ac: [1, 2], dod: [1, 2, 3, 4]}
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
A scan under a parent Git checkout treats a renamed file as a new component and loses the link to its curated information. Git reports names relative to the checkout while Groma stores names relative to the project.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Staged and committed renames inside a nested project keep the component, its curated relationships and its flow.
- [x] #2 The same scan still works at the Git root.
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
Exercise the existing staged and committed rename scan in a subdirectory as well as at the repository root. The current root-only fixture cannot detect a duplicate component on a nested scan. Let Git discover the checkout and report project-relative names. Check both cases and run the project checks.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
The nested scan created one new component before the fix. All five drift tests passed after it. The compiled scanner preserved the owner ID and edited description for staged and committed moves at both project depths. The full project check passed with 29 Node tests and 1,031 Bun tests. The suite skipped 67. The CLI build and readability review passed.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Git now discovers the enclosing checkout and reports rename candidates relative to the scanned project. Scans keep the original links and curated content at either depth.
<!-- SECTION:FINAL_SUMMARY:END -->
