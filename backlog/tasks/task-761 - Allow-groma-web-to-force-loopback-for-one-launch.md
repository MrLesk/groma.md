---
id: TASK-761
title: Allow groma web to force loopback for one launch
status: Done
assignee: []
created_date: '2026-12-24T18:42:52Z'
updated_date: '2026-12-24T18:55:04Z'
labels: []
dependencies: []
references:
  - src/cli.ts
  - src/viewers/web/server.ts
modified_files:
  - src/cli.ts
  - src/viewers/web/server.ts
  - docs/config.md
  - docs/viewers/web/index.md
  - README.md
  - test-bun/web-startup.test.ts
  - test-bun/web-browser-open.test.ts
type: feature
ordinal: 793000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Issue #274: embedding apps need a groma web session that stays local for one launch without editing the shared config.json that may intentionally set webHost for the team.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 groma web --loopback-only listens on 127.0.0.1 for that invocation, ignoring webHost in config.json and leaving the file unchanged.
- [x] #2 Every bind, including the availability probe and port retries, uses 127.0.0.1, and startup fails when that address is unavailable.
- [x] #3 Without the flag, config.json webHost handling and the network warning stay unchanged.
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
Add the CLI flag and pass it to startWebViewer. When set, choose defaultWebHost instead of reading webHost, probe 127.0.0.1 so an unavailable address fails as a host error rather than an occupied port, and keep the flag across retries. Cover the real listener with webHost 0.0.0.0 and ::, add a CLI launch test, and update the web host documentation.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Added --loopback-only to groma web and passed it to startWebViewer. With the flag the viewer skips listeningHost, listens on 127.0.0.1, probes loopback before binding so an unavailable address fails as a host error rather than an occupied port, and keeps the flag across startWebOnNextPort retries. Without the flag webHost handling and the network warning are unchanged; config.json is never written.

Verification: bun test --timeout 20000 test-bun/web-startup.test.ts test-bun/web-browser-open.test.ts passed with 12 pass, 5 platform skips and 0 fail. The new startup cases start the real listener with config.json webHost 0.0.0.0 and ::, assert host 127.0.0.1, the network address unreachable, no warning and config preserved. The CLI launch test asserts the printed 127.0.0.1 address and preserved config. bun run typecheck and biome lint on the changed files passed. A full bun run check reached the viewer suite, where unrelated environment limits failed (missing swiftc, Java release 25 unsupported, COBOL timeout) and the run exceeded 10 minutes; CI should run the complete suite. Local versions: Node 25.8.1, Bun 1.4.2 (CI uses Node 26.12.1, Bun 1.5.0).
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
groma web --loopback-only keeps one launch on 127.0.0.1 regardless of shared webHost and leaves config.json untouched.
<!-- SECTION:FINAL_SUMMARY:END -->
