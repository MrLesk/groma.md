---
id: TASK-730
title: Run the two large npm installation checks separately on older Node
status: Done
assignee:
  - '@codex'
created_date: '2026-12-14T21:10:33Z'
updated_date: '2026-12-14T21:11:36Z'
field_updated_at:
  status: '2026-12-14T21:11:36.645Z'
  content: '2026-12-14T21:11:36.645Z'
labels: []
dependencies: []
references:
  - test-bun/npm-packaging.test.ts
  - .github/workflows/ci.yml
modified_files:
  - .github/workflows/ci.yml
type: bug
ordinal: 763000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Windows CI timed out while two native packages were packed and installed at once on Node 16. The same runner completed both checks separately. Keep the installation scenarios and time limits intact.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The minimum-Node job runs both packaging cases with one concurrent test and the existing 60 second limit per case.
- [x] #2 The installed commands still exercise local, global, no-scripts, exit status, process lifetime and packaged CLI checks.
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
1. Compare Windows run 49390998260 durations and check the Bun concurrency flag against the pinned and installed runners.
2. Use the existing repository test concurrency setting for the older Node packaging step. Keep all assertions and time limits.
3. Build the actual CLI and exercise both package tests using Node 16.20.2 and npm 8.19.4.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
In run 49390998260 the Windows runner completed the local and global command case in 25.2s and the packaged CLI case in 37.6s in separate steps. When both packed and installed the native binaries together the packaged CLI took 52.4s and the other test exceeded 60s. The older Node job now uses the same one-test limit as test:viewer while preserving every test, its timeout and the matrix.
Built the standalone CLI and ran the exact package command with Bun 1.4.4, Node 16.20.2 and npm 8.19.4 on macOS. Both tests passed (27 assertions) in 25.82s total, matching their separate 14.5s and 11.3s durations. Checked the concurrency flag in both Bun versions (local 1.4.5, pinned 1.4.4) and the official Bun test guide. Parsed the workflow, checked its shell syntax and compared actionlint diagnostics with main. They were identical. The existing parallel blocks are not recognized by that linter. Code Hygiene skips YAML, so reviewed the one-line diff directly. No application or architecture files changed.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
The minimum Node version job now tests the two native npm packages one at a time. This avoids competition for disk and CPU during packing and installation without reducing test coverage.
<!-- SECTION:FINAL_SUMMARY:END -->
