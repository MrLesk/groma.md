---
id: TASK-731
title: Keep related tasks on the map after Git file renames
status: Done
assignee:
  - '@codex'
created_date: '2026-12-14T21:34:53Z'
updated_date: '2026-12-14T21:57:51Z'
field_updated_at:
  status: '2026-12-14T21:57:51.702Z'
  content: '2026-12-14T21:57:51.702Z'
labels: []
dependencies: []
references:
  - work-pins
  - scan-reconciliation
  - tui-session
  - work-sources
  - history-revisions
  - architecture-model
modified_files:
  - test-bun/web-workspace.test.ts
  - src/history/file-renames.ts
  - src/scan-renames.ts
  - src/types.ts
  - src/work/sources.ts
  - src/work/pins.ts
  - docs/agent-instructions/backlog.md
  - docs/viewers/web/index.md
  - groma/systems/groma-md/containers/cli/components/history-revisions.md
type: bug
ordinal: 764000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
A developer who opens an element should see the Backlog work that changed its sources before a rename. Keep the paths on the original task intact while locating the owner through Git in the correct checkout.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The live web and terminal views resolve task file references and modified files across confirmed staged and committed Git renames. The original task data and the task change history remain intact.
- [x] #2 Missing, deleted and ambiguous paths do not guess an owner. Exact links still work without Git. A combined map uses each project’s own history even if paths and task IDs are identical.
- [x] #3 The link follows the current owner after the map refreshes. The lookup shares Git work across tasks in one project and stays out of the rendering loop. The task linking guide covers the behavior.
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
1. Exercise the live task source and the shared pin and element lookup with a staged move, a committed move, and a multi-project checkout. Record what stops resolving.
2. Use Git rename evidence when loading live work. Keep lookup information separate from task paths, qualify it by project and refresh when Git or the work changes. Leave saved architecture and historical changes alone.
3. Update task linking guidance and run the focused flows, repository checks, architecture scan and review.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Scanned an isolated checkout with this task’s files. Applied the CLI-produced architecture changes and checked that every tracked file matches the scanned result.

Initially the combined map lost both tasks after a committed move. The work source now shares one read of local Git history per project and revision. It resolves only missing paths, checks staged moves when the work refreshes, and keeps the original path lists for task details and history. No Git operation runs during rendering.
Cold and complexity reviews found projects tracked by a parent checkout, a destination with a prior unrelated rename, and extensionless root references. Each failed in a real Git fixture before correction. Use project-relative paths and read moves newest first so a file cannot follow an earlier move by another file. Exact element IDs still take precedence over a file reference.
The combined test uses the same task ID and filenames in both projects. Pins, related items, project ownership and a second live move passed. Replacing a deleted file did not link the old task. In Chrome, standalone and embedded maps followed a second move without a page reload. The terminal showed the task on Product Catalog with its original modified file. All six fixture task files stayed byte-identical.
The focused suite passed 51 tests. The full check passed with 1,003 Bun tests and 67 local skips. Code Hygiene reported no findings in changed lines. Built the CLI and verified the guide. The repeated scan kept the same authored owner for the Git reader. Local Go, Java and Rust scanner workers were absent and the scan retained their previous data.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Task pins and the Tasks tab in live web and terminal maps follow confirmed file renames in each project. Original references, modified files and change history are preserved. Verified with two Git projects, real terminal and Chrome sessions, the full local check and a repeat scan.
<!-- SECTION:FINAL_SUMMARY:END -->
