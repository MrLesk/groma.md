---
id: TASK-775
title: Close the Backlog watcher cleanly when Backlog has already ended
status: Done
assignee:
  - '@claude'
created_date: '2026-12-25T22:55:25Z'
updated_date: '2026-12-25T23:14:58Z'
field_updated_at:
  status: '2026-12-25T23:11:11.756Z'
  content: '2026-12-25T23:14:58.261Z'
labels: []
dependencies: []
references:
  - plugins/work-sources/backlog/src/index.ts
modified_files:
  - test-bun/backlog-lifecycle.test.ts
  - plugins/work-sources/backlog/src/index.ts
type: bug
ordinal: 801000
workflow_history:
  - at: '2026-12-25T22:55:39Z'
    status: In Progress
  - at: '2026-12-25T23:11:11Z'
    from: In Progress
    status: Done
    checked: {ac: [1, 2, 3], dod: [1, 2, 3, 4]}
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
On macOS, stopping the watcher fails with EPERM when Backlog ended by itself and Groma has not noticed yet, for example while it is busy. Stopping `groma web` then prints a stack trace and exits with code 1. A Backlog process that prints something Groma cannot read and exits has the same effect.

macOS answers a signal to a process group with EPERM, not ESRCH, while every process in it has ended but is not yet reaped. The watcher ignores only ESRCH. Found while fixing the shutdown test in https://github.com/MrLesk/groma.md/pull/287.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 On macOS, closing a Backlog subscription whose process has already ended finishes without an error.
- [x] #2 When Backlog prints output Groma cannot read and exits, Groma reports it in one `Backlog watch:` line, without a stack trace or exit code 1.
- [x] #3 Closing a subscription still stops its running launcher and native child, and no other subscription.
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
1. Add one regression test to test-bun/backlog-lifecycle.test.ts and see it fail: end the Backlog process, keep Groma from noticing, close the watcher.
   - Rule and authority: closing a Backlog subscription resolves shutdown (TASK-367, criterion 1). Reproduced failure: close() threw EPERM in 30 of 30 tries on macOS.
   - Wrong result it detects: close() fails although there is nothing left to stop.
   - Gap: the existing tests only close watchers whose processes still run. The direct watcher is enough, a wrapped one takes the same path.
2. In stopProcess, treat EPERM like ESRCH for the group signal. The group belongs to the subscription and runs as the same user, so EPERM can only mean that all of it has ended. A group with a dead launcher and a running child still accepts the signal (25 of 25).
3. Reword the cleanup comment in the same test file, which gives EPERM as its reason.
4. Check the running map, the test under load, and bun run check.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Cause measured on macOS 27.3: a signal to a process group whose processes have all ended answers EPERM while they are exiting (121 of 121) and as zombies (853 of 853), and ESRCH once they are reaped. A group with a dead launcher and a running child accepts the signal, and the child ends (25 of 25).

Regression test: 24 of 24 runs failed with EPERM before the change, 24 of 24 passed after it. The whole test file passed 268 of 268 runs under load (six loops and five busy processes).

Running map with the installed Backlog CLI 2.0.2:
- `groma web`, paused with SIGSTOP while Backlog ended to force the timing, then asked to quit: 4 of 6 runs printed the stack trace and exited with code 1 before the change, 18 of 18 quit cleanly with code 0 after it.
- `groma web` with a Backlog that prints unreadable output and exits: the released 1.0.0 printed a stack trace and exited with code 1 (4 of 4). With the change it prints one `Backlog watch:` line and exits with code 0 (4 of 4).
- `groma web` with only the Backlog launcher killed: the native Backlog ends by itself within a second (3 of 3), and Groma quits normally (3 of 3).

The cleanup of the existing shutdown tests still does not close the watchers. Its comment now gives the lasting reason: cleanup must not depend on what the test checks.

Repository check, run in parts on a Mac at load 100 to 180: Biome, scrollbar check, typecheck and the 26 Node tests passed. Bun suite: 1063 passed, 68 skipped, 12 stopped at their time limit (Java, Scala, Kotlin, web export, npm packaging). All 12 passed when rerun on their own with the same limits, the scanner tests with packages built beforehand as in CI.

Terminal map: `groma view` in a pseudo terminal, quit with q in the same two cases, ended with code 0 and no error with the change (14 of 14 and 6 of 6) and also without it (8 of 8 and 6 of 6). The error was only seen in `groma web`.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Closing a Backlog subscription no longer fails on macOS when Backlog has already ended. stopProcess now ignores EPERM as well as ESRCH for the signal to its own process group, because macOS answers EPERM while the ended processes are not yet reaped.

One regression test in test-bun/backlog-lifecycle.test.ts closes a watcher whose process was just killed. It failed 24 of 24 times before the change and passes after it. In the running web map, quitting right after Backlog ended and a Backlog that prints unreadable output both end cleanly now. The existing tests still show that closing stops the launcher and the native child, and no other subscription.
<!-- SECTION:FINAL_SUMMARY:END -->
