---
id: TASK-702
title: Preserve the root project when opening shared task IDs in Backlog
status: Done
assignee:
  - '@codex'
created_date: '2026-12-11T22:05:56Z'
updated_date: '2026-12-11T22:11:26Z'
labels: []
dependencies: []
references:
  - src/viewers/web/embedding.ts
modified_files:
  - test-bun/web-embedding.test.ts
  - src/viewers/web/embedding.ts
  - docs/viewers/web/index.md
type: bug
ordinal: 736000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Selecting root:TASK-1 on a combined map currently sends Backlog an unqualified TASK-1. The host can open a different project with that ID, exposing the wrong task for editing.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 An embedded Backlog map sends the local task ID and its project for a qualified task, including the root.
- [x] #2 The parent and both child tasks in a three-project workspace with the same task ID open in their respective projects.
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
1. Extend the embedded viewer coverage to open search results for two projects sharing one local task ID. The combined map distinguishes the owners, but the root message drops its key. Current embedding tests cover view navigation only. Check both task messages received by Backlog.
2. Keep the existing owner key when passing a qualified selection to the host. Leave standalone selection, unqualified task IDs and task storage unchanged.
3. Run focused and full checks, verify the embedded browser with a parent and two children, then review the changed lines.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
The new search-to-host test failed because the message omitted the root key. Preserving that key fixed the failure. In a browser, selecting root:TASK-1, checkout-api:TASK-1 and storefront-web:TASK-1 opened three distinct Backlog descriptions in the right projects. ORB-1, COM-1 and STORE-3 also opened correctly on the full and nested maps.

All 7 focused tests passed. The full bun run check passed with 29 Node and 992 Bun tests passing, 67 skipped and no failures. Code Hygiene found no issues in the changed lines. The viewer guide now documents how Backlog handles shared IDs.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Embedded Groma keeps the owning project when it sends a task to Backlog, including the root of the displayed map. Regression tests and six browser selections verified the fix with shared and unique task IDs.
<!-- SECTION:FINAL_SUMMARY:END -->
