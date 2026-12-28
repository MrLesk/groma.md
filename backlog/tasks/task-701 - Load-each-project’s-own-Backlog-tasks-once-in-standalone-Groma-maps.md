---
id: TASK-701
title: Load each project’s own Backlog tasks once in standalone Groma maps
status: Done
assignee:
  - '@codex'
created_date: '2026-12-11T21:44:20Z'
updated_date: '2026-12-11T21:51:15Z'
labels: []
dependencies: []
references:
  - plugins/work-sources/backlog/src/index.ts
modified_files:
  - test-bun/backlog-cli.test.ts
  - plugins/work-sources/backlog/src/index.ts
  - docs/product-model.md
  - docs/viewers/creating-a-plugin.md
  - docs/viewers/index.md
type: bug
ordinal: 735000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Opening a three-level architecture map in standalone Groma collects the tasks below each parent and then collects each child again. A workspace with 18 tasks has 48 entries and some lack assignees and progress. Embedded Groma reads each project locally and shows the right set.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The standalone combined map loads each project’s tasks once, retaining assignees, acceptance progress and references, including work at the root and intermediate levels.
- [x] #2 Initial listing, live updates and task details use the owning project. Distinct tasks that share an ID across projects remain distinct.
- [x] #3 A regression test covers local reads, watching and details. Standalone and embedded task sets agree for the sample root and both nested projects.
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
1. Extend the existing Backlog CLI fixture. Groma combines work once per mounted project, as in the embedded viewer. Unscoped reads repeat descendants and make shared task IDs ambiguous. The old fixture ignored project scope. Distinguish parent and child results in the initial list, watched list and opened detail.
2. Scope the standalone adapter to the current project with --project . for list, watch and view. Keep the existing map aggregation. The viewer docs require upgrade guidance when a required option is missing. Extend the current unsupported-option cases to cover --project and document the per-project commands.
3. Compare task IDs and metadata in standalone and embedded maps at the root and both parent projects. Verify live updates and same-ID task details in isolated projects, run bun run check and review the diff.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Before the fix, standalone counts were 48, 17 and 11 for an eight-project tree whose embedded counts were 18, 9 and 6. The root map had 15 pins in both viewers, hiding the repeated entries. The regression test failed before the change with an ambiguous task ID.
After scoping all three reads, both viewers returned 18, 9 and 6 tasks with equal IDs, titles, statuses, assignees, acceptance counts, references and modified files. Reassigning one intermediate task and restoring it in a temporary copy updated both viewers live. The other 17 tasks were unchanged.
In an isolated parent and two children sharing TASK-1, the standalone source returned three distinct tasks with their own descriptions. Previously it returned five entries and failed to open the parent task.
All 21 focused tests passed. bun run check passed with Node 26.12.1 and Bun 1.4.5 (29 Node tests and 991 Bun tests passed, 67 skipped). Lint reported two warnings and two notes outside this change. Code Hygiene found no issues on changed lines. Updated the work source and viewer docs with the CLI requirements.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Standalone Groma reads, watches and opens tasks in their owning project. Parent maps now match embedded task sets, and a shared ID opens the correct task. Backlog must support --project . for task commands. Older CLIs receive upgrade guidance.
<!-- SECTION:FINAL_SUMMARY:END -->
