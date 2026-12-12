---
id: TASK-710
title: Keep task links and files in their owning project on combined maps
status: Done
assignee:
  - '@codex'
created_date: '2026-12-12T00:44:03Z'
updated_date: '2026-12-12T00:51:44Z'
labels: []
dependencies: []
references:
  - src/work/supergraph-work.ts
  - src/work/pins.ts
  - src/viewers/web/supergraph-routes.ts
modified_files:
  - test-bun/web-workspace.test.ts
  - packages/work-source/src/index.ts
  - src/work/supergraph-work.ts
  - src/work/pins.ts
  - src/viewers/web/task-diff/view.ts
  - src/viewers/tui/navigation-details.ts
  - src/viewers/web/embedding.ts
  - src/viewers/web/render.ts
  - test-bun/web-embedding.test.ts
  - src/viewers/web/task-diff/control.ts
  - src/viewers/web/supergraph-routes.ts
  - src/viewers/web/map-session.ts
  - src/viewers/source/diff.ts
  - src/view-host.ts
  - docs/viewers/web/index.md
  - test-bun/tui-source.test.ts
  - src/viewers/tui/panes/details.ts
  - test-bun/navigation.test.ts
  - test-bun/work-folding.test.ts
  - src/supergraph-id.ts
type: bug
ordinal: 744000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
In the combined map STORE-1 shows four references for its two saved entries. A child task without files can request a diff from the root repository. Root element IDs and paths are also prefixed even though root elements on the map are local.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 List each original reference once. Resolve IDs, source paths and pins within the owning project, including the root and a child with the same local names.
- [x] #2 Use that project to open the Backlog task and read file changes, including when a task has no file or shares an ID with another project.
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
1. Reproduce duplicate references and wrong project lookup in a combined workspace. The pin tests cover individual projects. Exercise combined work with identical local paths, root IDs, a URL and repeated task IDs.
2. Keep the saved task values and reuse the map project key for resolution, embedded task selection and Git reads. Check project-specific pins, file changes and the standalone and embedded viewers.
3. Run focused and repository checks. Review the shared task lookup and document scoped references.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Reproduced the doubled references in the browser and the combined checkout test before changing the merge. Compared task IDs, counts and details against Backlog across eight Orbit scopes. Verified both STORE-1 links and opened Storefront Shell from the file. Checked STORE-2 against a child commit and STORE-3 against its working tree in an isolated checkout. Used tui-test for the map and task record, including a project with no Git history. Review found shared actors and a file appearing in both sections needed separate handling. Reproduced both and fixed them. A suite started during those edits saw the earlier module with the updated tests. A clean run passed with 29 Node and 995 Bun tests, 67 skipped. Subsequent focused checks passed with 40 tests, type checking and lint. Completed both simplicity reviews, specification and quality review and Code Hygiene.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Kept paths and references local and recorded the owning project once. Pins, open tasks, terminal rows and file diffs now follow that project. Verified root and child tasks including repeated IDs, shared actors and identical local paths.
<!-- SECTION:FINAL_SUMMARY:END -->
