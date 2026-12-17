---
id: TASK-753
title: Keep the hosted Backlog task stream connected while idle
status: Done
assignee:
  - '@codex'
created_date: '2026-12-17T22:28:21Z'
updated_date: '2026-12-17T22:36:37Z'
field_updated_at:
  content: '2026-12-17T22:36:37.001Z'
  status: '2026-12-17T22:36:37.001Z'
labels: []
dependencies: []
references:
  - src/work/supergraph-work.ts
modified_files:
  - test-bun/work-source-selection.test.ts
  - src/work/supergraph-work.ts
type: bug
ordinal: 786000
workflow_history:
  - at: '2026-12-17T22:28:22Z'
    status: In Progress
  - at: '2026-12-17T22:36:37Z'
    from: In Progress
    status: Done
    checked: {ac: [1, 2], dod: [1, 2, 3, 4]}
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
While Groma runs inside Backlog, its task subscription silently disconnects and retries when the board is quiet. A task change during the reconnect gap can miss the open map.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The hosted task stream stays connected across an idle period and reports the next task change.
- [x] #2 Closing the subscription still cancels the stream and ordinary task reads keep their timeouts.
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
1. Exercise the hosted subscription in an isolated work source test. Current coverage checks host discovery but misses the idle timer that causes reconnections and the cancellation signal.
2. Disable the fetch idle timer only on the hosted task stream.
3. Run repository checks and verify that the same connection receives the next change after a normal idle period.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
A quiet hosted task stream reconnected repeatedly under a four-second Bun timeout. The regression test failed before the fix and now checks idle handling, delivery, cancellation and a normal task read. The compiled Backlog workspace kept all eight task streams open and delivered an edit from Storefront.

bun run check passed with 29 Node tests and 1,033 Bun tests passing, 68 skipped and no failures. Code Hygiene reported no findings in the changed lines. No public contract changed.

Verified the same hosted work socket was still connected after 393 seconds with the normal Bun timeout. A CLI edit then reached all three open maps. Closing the test server also stopped Groma.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Groma waits for the next Backlog task event even after a long quiet period. Normal task requests keep their timeout and closing the watch cancels the stream.
<!-- SECTION:FINAL_SUMMARY:END -->
