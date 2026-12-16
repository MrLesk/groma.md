---
id: TASK-749
title: Read task diffs from the owning project in a shared Git checkout
status: Done
assignee:
  - '@codex'
created_date: '2026-12-16T09:15:58Z'
updated_date: '2026-12-16T09:29:47Z'
labels: []
dependencies: []
references:
  - src/viewers/source/diff.ts
  - test-bun/work.test.ts
  - src/history/revisions.ts
modified_files:
  - test-bun/work.test.ts
  - src/history/revisions.ts
type: bug
ordinal: 782000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
In a combined map, a task path is relative to its mounted project. When the project is a tracked folder, Git reads that path at the checkout root. A task changing src/orders.ts can show the parent project’s code as the old version or say a committed edit is unchanged.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 A live task in a mounted folder compares its working copy with its own file at HEAD, even if a file at the same relative path exists in the parent project.
- [x] #2 A completed task shows both versions from its own project at the commit and parent. Neither version comes from the checkout root.
- [x] #3 File names in the task stay project-relative and standalone task diffs still use the same paths.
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
1. Use Git's project-relative object path when reading historical file contents. Preserve the local file name reported to both viewers.
2. The combined-map contract says files come from the owning project. Existing tests check links and pins, but never compare actual old and new lines for a task in a tracked folder. Put a different file at the same path in the checkout root, then check the active and completed task's hunks.
3. Verify standalone and nested task diffs through the viewer and run the repository checks.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
For a change from service = 1 to service = 2, the active diff showed parent = 27 as the deleted line. After committing, the same change appeared unchanged.

The new test previously showed the checkout root's line instead of the mounted project's line. The working and completed diffs now both show the local before and after text. All 18 work, workspace and revision tests passed.

Opened the completed task's file in the terminal and read the web task-diff response in a tracked subfolder. Both showed the local edit. A separate task at a checkout root also showed its own lines. The terminal and web checks used Backlog.md built at ad398c5. The published 1.57.4 CLI rejects the existing --project . selector on this fixture.

With npm 11 and an isolated test home, bun run check passed (29 Node, 1,029 Bun, 67 skipped). Codehygiene flagged no changed lines. The repository scan changed no architecture records.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Task history reads files relative to the owning project. Live and completed task diffs keep the project-relative name even when the checkout root has another file with that name.
<!-- SECTION:FINAL_SUMMARY:END -->
