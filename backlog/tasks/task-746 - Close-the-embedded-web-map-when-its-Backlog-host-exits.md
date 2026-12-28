---
id: TASK-746
title: Close the embedded web map when its Backlog host exits
status: Done
assignee:
  - '@codex'
created_date: '2026-12-16T19:04:23Z'
updated_date: '2026-12-16T19:24:26Z'
field_updated_at:
  content: '2026-12-16T19:24:26.539Z'
  status: '2026-12-16T19:24:26.539Z'
labels: []
dependencies: []
references:
  - src/cli-lifecycle.ts
  - src/cli.ts
modified_files:
  - test-bun/web-browser-open.test.ts
  - src/cli-lifecycle.ts
  - src/cli.ts
  - src/viewers/web/server.ts
priority: high
type: bug
ordinal: 779000
workflow_history:
  - at: '2026-12-16T19:04:24Z'
    status: In Progress
  - at: '2026-12-16T19:24:26Z'
    from: In Progress
    status: Done
    checked: {ac: [1, 2, 3], dod: [1, 2, 3, 4]}
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
When Backlog is killed, its embedded Groma server can keep its port open, keep architecture subscriptions alive and retry the missing host once per second per project.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 A hosted web map releases its server and subscriptions when its Backlog host disappears, including when started through the Groma npm launcher.
- [x] #2 Ctrl+C and normal shutdown continue to close the map once. Independent web sessions and their task watches keep their own lifetimes.
- [x] #3 Verify that a real embedded workspace stops reconnecting after the loss of Backlog and that normal task updates still reach the browser.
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
1. Reproduce the surviving map and repeated task requests after Backlog exits. Add a process test that loses its host during a live stream.
2. Follow the input pipe held by Backlog for this viewer. Use the same guarded stop for host loss, hangup and termination. Let the map finish its streams before dropping idle connections. Keep standalone sessions independent.
3. Run the full repository check, then verify both direct and wrapped shutdown with real Backlog and Groma builds.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Before the change, killing Backlog alone left the viewer responding to requests. Eight workspace feeds made 32 more attempts in four seconds. The process regression first timed out, then exposed a connection reset when the server dropped the live response before the site could close it. The test now verifies a complete response, process exit and port release.

With Backlog BACK-1075 on macOS, Ctrl+C, SIGTERM, terminal hangup and forced host loss each closed eight architecture watches and eight task feeds. No reconnects followed. The native and npm paths both delivered a real task change to Chromium and released both ports. An independent Groma viewer kept its eight task watches until its own stop.

bun run check passed with the CI versions of Node 26.12.1, npm 11.20.0 and Bun 1.4.4. All 29 Node tests and 1,029 Bun tests passed, with 67 skips. The built CLI also passed the npm packaging test that requires GROMA_TEST_CLI. An initial run with npm 12 produced a different pack JSON shape. The integration uses a private opt-in environment variable and changes no public command or configuration.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
The embedded viewer now closes its server, watchers and task feeds when its Backlog host disappears, including through the npm launcher. Closing the live streams before dropping sockets prevents connection resets. Verified with the repository checks, a process regression and real browser runs. Host-loss detection requires a Backlog version that supplies the session pipe.
<!-- SECTION:FINAL_SUMMARY:END -->
