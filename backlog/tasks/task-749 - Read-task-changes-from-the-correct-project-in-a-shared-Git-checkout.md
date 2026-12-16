---
id: TASK-749
title: Read task changes from the correct project in a shared Git checkout
status: Done
assignee:
  - '@codex'
created_date: '2026-12-16T20:30:04Z'
updated_date: '2026-12-16T20:32:58Z'
field_updated_at:
  content: '2026-12-16T20:32:58.808Z'
  status: '2026-12-16T20:32:58.808Z'
labels: []
dependencies: []
references:
  - src/history/revisions.ts
  - https://github.com/MrLesk/groma.md/pull/267
modified_files:
  - test-bun/work.test.ts
  - src/history/revisions.ts
priority: high
type: bug
ordinal: 782000
workflow_history:
  - at: '2026-12-16T20:30:05Z'
    status: In Progress
  - at: '2026-12-16T20:32:58Z'
    from: In Progress
    status: Done
    checked: {ac: [1, 2], dod: [1, 2, 3, 4]}
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
When a project uses its parent’s Git checkout, the task diff can show the parent’s same-named source or report no changes for a completed task. The map must compare the selected project’s own history.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 An active task compares the mounted file on disk with that project's committed file.
- [x] #2 The completed task shows the same edit from its commit even if the parent has a file with the same name.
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
Exercise a mounted task through the shared diff reader using a parent file with the same name. The existing navigation test opens the diff but cannot detect the wrong source. Check deleted and added lines before and after commit, ask Git for paths relative to the selected project, and run the project checks.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
The failing diff removed a line from the parent instead of the selected project. All 16 work and workspace tests passed with the fix. A mounted TypeScript example showed the same child change before and after the task commit. The full project check passed with 29 Node tests and 1,031 Bun tests. The suite skipped 67. The CLI build and readability review passed.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Historical reads now ask Git for a path relative to the selected project. Active and completed task views compare the same local file even when a parent owns a file with the same name.
<!-- SECTION:FINAL_SUMMARY:END -->
