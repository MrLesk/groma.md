---
id: TASK-721
title: Make the npm launcher's early Ctrl+C check deterministic
status: Done
assignee:
  - '@codex'
created_date: '2026-12-13T23:26:04Z'
updated_date: '2026-12-13T23:40:15Z'
field_updated_at:
  status: '2026-12-13T23:40:15.699Z'
  content: '2026-12-13T23:40:15.699Z'
labels: []
dependencies: []
references:
  - test/npm-launcher.test.ts
  - test/fixtures/npm-launcher/native.cjs
modified_files:
  - test/npm-launcher.test.ts
  - test/fixtures/npm-launcher/native.cjs
type: bug
ordinal: 754000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
On the macOS CI runner the native fixture sometimes exits with code 7 before the parent can deliver a queued interrupt. The launcher already forwards the signal. Test delivery and the resulting status in a defined order without replacing the real child process.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Exercise the same pre-creation SIGINT with a real, interruptible native child. The test must observe status 130, and fail if the queued signal is dropped.
- [x] #2 Keep normal exit 7 and process-group cases covered. Check the original failing schedule, the launcher suite and the repository checks. Do not change the production launcher's exit contract.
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
1. Confirm the failure on macOS and trace the signal. A local probe lets the native process run while its parent loses the CPU inside spawn. The wrapper sends SIGINT, but the immediate exit has already won.
2. Keep the existing exit-code assertion, and gate only the pre-creation fixture's voluntary exit on the launcher returning. Preserve other startup, exit and cleanup tests.
3. Exercise the delayed and ordinary schedule and a disposable copy with signal forwarding removed. Run the normal checks, then follow CI.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Reproduced macOS run 49177331761 locally by letting the real child finish during the parent’s spawn call. It returned 7 even though SIGINT was forwarded. The new child waits on the launcher’s pipe only in the pre-creation test. Both the ordinary schedule and the delayed one exit 130. Removing signal forwarding in a disposable copy still fails with 7. All 10 launcher tests and 29 Node tests passed. Lint and types passed. Seven unrelated Bun tests hit their existing limits during heavy machine load. All 24 tests in those three files passed together at the original limits and concurrency after load fell. Code Hygiene reported no findings in the two changed files.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Keep the real child alive while the launcher forwards an early Ctrl+C. The test still catches a lost signal and verifies the native exit status. Production behavior is unchanged.
<!-- SECTION:FINAL_SUMMARY:END -->
