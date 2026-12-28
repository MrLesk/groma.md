---
id: TASK-708
title: Recognize the running Backlog host during map setup and recovery
status: Done
assignee:
  - '@codex'
created_date: '2026-12-12T00:31:49Z'
updated_date: '2026-12-12T00:36:01Z'
labels: []
dependencies: []
references:
  - plugins/work-sources/backlog/src/index.ts
  - src/init-command.ts
modified_files:
  - test-bun/work-source-selection.test.ts
  - plugins/work-sources/backlog/src/index.ts
  - src/init-command.ts
  - docs/viewers/web/index.md
type: bug
ordinal: 742000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Groma offers to download Backlog or opens the map read-only when the server supplying its tasks is not also installed on PATH. The running host already supplies tasks and initializes the project.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 First setup recognizes the running Backlog host and records its version without installing or initializing a second copy.
- [x] #2 Existing maps accept a host that meets the configured version. Standalone checks and the configured minimum version still apply.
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
1. The existing version tests probe the local CLI only. Reproduce setup and readiness in a child process with a host and without a backlog command. Confirm an older host does not satisfy the minimum.
2. Use the version the active host sends for setup and plugin checks. Leave standalone discovery and scanner restoration alone.
3. Exercise fresh setup and recovery in temporary Backlog projects. Run focused and repository checks.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
The original regression failed with no CLI on PATH. The child process now verifies setup, host version recording and minimum version checks. In a temporary browser project the scan kept Backlog 1.57.4, and the recovered map allowed editing. Reviewed standalone detection and updated the setup guide. bun run check passed with 29 Node and 994 Bun tests, 67 skipped. Code Hygiene found no changed lines to address.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Setup and recovery use the version of the Backlog server providing tasks. A standalone map still checks the local CLI. Tested both modes and the older host case.
<!-- SECTION:FINAL_SUMMARY:END -->
