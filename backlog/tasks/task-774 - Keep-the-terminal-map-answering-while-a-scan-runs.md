---
id: TASK-774
title: Keep the terminal map answering while a scan runs
status: Done
assignee:
  - '@claude'
created_date: '2026-12-25T19:17:19Z'
updated_date: '2026-12-25T19:56:27Z'
field_updated_at:
  content: '2026-12-25T19:56:27.989Z'
  status: '2026-12-25T19:56:27.989Z'
labels: []
dependencies: []
references:
  - src/scanner/registry.ts
  - src/view-host.ts
  - scanner-registry
  - tui-session
modified_files:
  - src/scanner/scan-thread.ts
  - src/scanner/scan-thread-worker.ts
  - src/scanner/registry.ts
  - src/scanner/modules/readiness.ts
  - scripts/build.ts
  - src/view-host.ts
  - src/viewers/tui/model.ts
  - src/viewers/tui/map/map.ts
  - src/viewers/tui/map/layout/parts.ts
  - scripts/card-map/types.ts
  - scripts/card-map/main.ts
  - test-bun/helpers.ts
  - test-bun/scan-thread.test.ts
  - docs/product-model.md
  - docs/viewers/index.md
  - docs/viewers/creating-a-plugin.md
  - docs/scanners/index.md
  - docs/scanners/creating-a-plugin.md
  - groma/systems/groma-md/containers/cli/components/scanner-registry.md
  - groma/systems/groma-md/containers/cli/components/tui-session.md
  - src/scanner/import-scanner.ts
  - src/sheet/types.ts
  - src/sheet/place.ts
  - src/sheet/compose.ts
  - src/sheet/drafts/lay.ts
  - src/sheet/drafts/boxes.ts
  - src/viewers/source/structure.ts
  - src/sheet/scene.ts
  - test-bun/architecture-color.test.ts
  - test-bun/architecture-icons.test.ts
  - test-bun/flows.test.ts
  - test-bun/iso-map.test.ts
  - test-bun/revision-comparison.test.ts
  - test-bun/sheet-compose.test.ts
  - test-bun/sheet-drafts.test.ts
  - test-bun/sheet-route-space.test.ts
  - test-bun/sheet-route.test.ts
  - test-bun/sheet-scene.test.ts
  - test-bun/terminal-session.test.ts
  - test-bun/unidentified-container.test.ts
  - test-bun/web-appearance-preview.test.ts
  - test-bun/web-c4-filter.test.ts
  - test-bun/web-map-controls.test.ts
  - test-bun/web-selection-camera.test.ts
  - groma/systems/groma-md/containers/cli/components/map-placement.md
type: bug
ordinal: 800000
workflow_history:
  - at: '2026-12-25T19:17:20Z'
    status: In Progress
  - at: '2026-12-25T19:56:27Z'
    from: In Progress
    status: Done
    checked: {ac: [1, 2, 3, 4, 5, 6, 7], dod: [1, 2, 3, 4]}
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
When `groma view` opens on a project with a heavy first scan, the map appears and then gives no answer to keys or the mouse. On Backlog.md it stands still for 1.7 s, on a busy computer for up to 4.5 s, and again after every saved file.

There are two causes. The scanners that compute in TypeScript, such as React and TypeScript, run on the thread that also reads keys and draws. And after every scan the terminal viewer calculates the routes of the web map, which it never draws: it finds its own.

Alex was shown two ways on 2026-12-25: a new thread for every scan, or threads that stay open between scans. Alex chose the new thread for every scan ("Build it"). Its cost is accepted: about 3 s more processor time per saved file on Backlog.md, because every scan loads its scanner again. In return the open map holds about 100 MB instead of 300 MB or more.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 While the first scan of Backlog.md runs and after a saved file, the terminal map never works for more than 100 ms without answering keys, measured the same way before and after the change.
- [x] #2 A scan of Backlog.md that starts without records writes the same records as before the change.
- [x] #3 Scanner packages and the scanner contract stay as they are.
- [x] #4 A scanner in its own thread still reports its progress and its failures, and still ends what it started when the scan is stopped.
- [x] #5 The standalone executable scans.
- [x] #6 The documentation says where a scan runs and what the terminal map takes from the shared sheet.
- [x] #7 What a scanner prints still cannot land on the open terminal map, and `groma scan` still prints it.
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
1. `src/scanner/scan-thread.ts` runs one scan in a thread that ends with the scan; `scan-thread-worker.ts` is what runs in it. Progress, printed text and the request to stop travel as messages, a failure as the error of the thread.
2. `src/scanner/import-scanner.ts` holds the loading of a scanner, moved out of the registry, so that a scan thread loads nothing else of Groma.
3. `src/scanner/registry.ts` gives every configured scanner such a scan. The scanner itself is no longer loaded when the list loads. One that cannot be loaded fails when it scans, and is tried again like every other failed scan. `configuredPlugin` only joined its arguments after that and is gone.
4. `scripts/build.ts` puts the new worker into the standalone executable.
5. The terminal viewer takes the placement of the shared sheet (`placeMap`) without the routes, which only the web map draws. `SheetScene` is that `Placement` with routes, side by side in `src/sheet/types.ts`. `sheetScene`, which only tests still call, moves to `test-bun/helpers.ts`.
6. Documentation: product model, viewers, scanners.

OKF and C4: nothing stored changes. The threads are part of the Groma application container; they are no container of their own.

Left as it is: leaving the map still waits for the running scan to end, and opening the code outline of a part loads its scanner in the viewer.

Tests (rule, wrong result, gap):
- The host keeps answering while a scanner computes (the request, AC 1). Wrong: the scan occupies the thread of the host. No test has a scanner that computes without a break. The scanner of the new test blocks its thread until a file exists that the host writes in a later turn of its event loop. It reports progress first, so the test also shows that progress arrives.
- The host prints what a scanner prints (`view-host.ts`: a message printed over the map would tear it; AC 7). Wrong: a thread prints past the console that the map captures, seen in review. No test had a scanner that prints.
- Stopping a scan reaches the scanner (contract of `ScanContext.signal`, AC 4). Wrong: the signal stays in the host, so a scanner never ends the process it started. The existing test gives the registry a plugin object, which never crosses a thread.
- No new test for failures and scanners that cannot be loaded (`scanner-settings-lifecycle` covers them), for the executable (`compiled-scanner` scans with it) and for the sheet without routes (the type check rejects a reader of them). Records are compared by hand on Backlog.md.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
One review round, a cold one and one with the full context. Both kept the approach. Applied: `configuredPlugin` is gone, `importScanner` has its own file, `Placement` stands beside `SheetScene`, `sheetScene` moved to the tests. The cold review also found a defect: what a scanner prints no longer passed the console that the open map captures, and landed on the map. Reproduced, fixed and covered by a test (criterion 7).

Measured on Backlog.md in a 160x46 terminal, before and after, with a probe that reports every stretch of 50 ms or more in which the viewer works without answering:
- Longest stretch: 1,256 ms in the first scan and 1,087 ms after a saved file; after the change never 50 ms or more. On a busier Mac 2,051 and 1,299 ms; after the change 68 ms and none.
- Slowest answer to a key in the first scan: 1,435 and 37 ms.
- Map on screen: 0.8 and 0.2 s. First scan done: 3.9 and 2.3 s. Saved file on the map: 3.1 to 3.4 and 2.1 s.
- Processor time per saved file: 4.1 to 5.7 and 7.7 to 7.9 s, on the busier Mac 5.1 to 6.8 and 9.1 to 9.9 s.
- Memory of the open map: 372 and 126 MB, after two saved files 363 and 99 MB.
- Keycloak (13,000 files): longest stretch 852 and 174 ms. What is left is the work of Groma itself before and after the scans.

Verification on the final state:
- Criterion 1 by the measurements above.
- Criterion 2: a scan from nothing writes 406 pages before and after, all identical. All four zooms of the terminal map, with and without a chosen part, draw the same.
- Criterion 3: nothing under `plugins/` or `packages/` changes.
- Criterion 4 by the tests in the plan. Leaving the map in the first scan of a project in several languages leaves no process behind. Broken scanners report the same messages, apart from the wording of Bun for a missing package.
- Criterion 5: `compiled-scanner` passes. The executables from before and after write the same 73 components from Go, Rust, C#, Python, Swift and Java. The new one is 0.02 MB larger.
- Criterion 6 in the product model and the guides for viewers and scanners.
- Criterion 7 by the test in the plan, and with a scanner that prints: nothing reaches the open map, and `groma scan` prints the same lines to the same streams, from source and from the executable.
- The parts of `bun run check`: Biome with the five warnings of before, the scrollbar lint, TypeScript, 26 Node tests and 1,071 Bun tests pass. 68 Bun tests skip because the toolchain or packaged build they need is not present here.
- In the first of two full runs the test "closing a wrapped watcher only stops its own processes" failed. This change does not touch it: without the change it fails 60 of 366 times on a busy Mac, because `ps` still lists a process that is just ending.
- Linux and Windows only by CI.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
The terminal map keeps answering while a scan runs. On Backlog.md it stood still for more than a second in the first scan and after every saved file; now it never works 0.1 s without answering a key.

Every scan runs in a thread that ends with it (`src/scanner/scan-thread.ts`), and the terminal viewer no longer computes the routes of the web map. Records, scanner packages and the scanner contract are unchanged. The price is about 3 s more processor time per saved file on Backlog.md, which Alex accepted; the open map holds about 100 MB instead of about 370 MB.

Left as it is: after leaving the map during a scan, the prompt still waits for that scan to end.
<!-- SECTION:FINAL_SUMMARY:END -->
