---
id: TASK-746
title: Show completed task diffs after GitHub squash merges
status: Done
assignee:
  - '@codex'
created_date: '2026-12-16T09:15:53Z'
updated_date: '2026-12-16T09:29:20Z'
labels: []
dependencies: []
references:
  - src/history/revisions.ts
  - src/viewers/source/diff.ts
  - test-bun/web-revisions.test.ts
  - docs/agent-instructions/backlog.md
modified_files:
  - test-bun/web-revisions.test.ts
  - src/history/revisions.ts
  - docs/agent-instructions/backlog.md
type: bug
ordinal: 779000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Opening completed TASK-690 reports that the commit is missing. GitHub appended (#253) to the task ID and title in 5631a037, as the repository's squash merge instructions specify. The task viewer currently looks only for the bare subject.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Opening a completed task finds its newest commit by exact ID and title, with or without GitHub's trailing numeric pull request number in parentheses.
- [x] #2 A different title, additional words or a non-numeric suffix cannot capture the task. An unmatched task still reports a missing commit.
- [x] #3 The task's file changes compare the matched commit with its parent, even after later edits.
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
1. Keep the exact task subject match. Accept GitHub's numeric PR suffix at the end of a squash commit, using the newest matching commit on the current branch.
2. The repository's squash convention is missing from web history tests. Open the diff for a completed task after a squash and unrelated later edits to catch a missing commit or the wrong revision. Check a bare subject and a similar but unmatched subject.
3. Document the supported subjects. Verify a real merged task and run the repository checks.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Reproduced on TASK-690. Its merged commit 5631a037 ends in (#253), and opening its changes reports Commit not found.

The Git regression failed on the unmodified code with Commit not found for TASK-2. It now selects the intended squash commit and its parent despite a newer, similarly titled commit. The bare subject still works and a non-numeric suffix finds no commit. The three revision tests passed.

Opening the real TASK-690 now returned 5631a037 with all 17 file diffs. In a disposable checkout, the terminal file reader and web task-diff response both showed the correct old and new lines for a squash commit. The terminal and web checks used Backlog.md built at ad398c5. The published 1.57.4 CLI rejects the existing --project . selector on this fixture.

With npm 11 and an isolated test home, bun run check passed (29 Node, 1,029 Bun, 67 skipped). Codehygiene flagged no changed lines. The repository scan changed no architecture records.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Completed work now uses the latest matching commit whether the subject is the task ID and title alone or has GitHub's numeric squash suffix. The Backlog guide documents both forms.
<!-- SECTION:FINAL_SUMMARY:END -->
