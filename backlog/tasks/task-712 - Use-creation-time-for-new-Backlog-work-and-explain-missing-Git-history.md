---
id: TASK-712
title: Use creation time for new Backlog work and explain missing Git history
status: Done
assignee:
  - '@codex'
created_date: '2026-12-12T14:50:57Z'
updated_date: '2026-12-12T14:55:58Z'
labels: []
dependencies: []
references:
  - plugins/work-sources/backlog/src/index.ts
  - src/viewers/source/diff.ts
modified_files:
  - test-bun/backlog-cli.test.ts
  - plugins/work-sources/backlog/src/index.ts
  - src/viewers/source/diff.ts
type: bug
ordinal: 746000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Standalone task activity can show an older edit ahead of a new task. Opening modified files before the first Git commit shows raw Git errors in the same live-work panel.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Initial reads and watch updates keep actual edit times and fall back to creation time for unedited tasks, matching Backlog.
- [x] #2 Active and completed task file views explain missing Git history without raw Git output, with existing comparisons preserved when a commit exists.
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
1. Extend the existing Backlog CLI read/watch test. It checks IDs, so it misses a missing creation time and an overwritten edit time. Match the embedded creation-time fallback.
2. Reproduce the raw Git error on active and completed tasks through the task diff flow. Use the existing Git history check for the owning project and verify a valid diff after a commit.
3. Verify with focused checks, the full Groma suite and isolated maps.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
The CLI fixture failed with a blank timestamp before the fix. All 24 task timestamps matched the embedded map after the fix. Test requests for active and completed tasks both showed a readable explanation before the first commit. A disposable project with Git history returned a working-tree diff and a matching commit diff. The full Groma check passed (29 Node and 996 Bun tests, 67 skips). Code hygiene found nothing on changed lines. No command, storage or public API change.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Standalone work uses the creation time until a task is edited. Modified files explain when Git has no history. Verified snapshots and task diffs with and without history.
<!-- SECTION:FINAL_SUMMARY:END -->
