---
id: TASK-750
title: Prepare standalone Groma builds for Bun 1.5
status: Done
assignee:
  - '@codex'
created_date: '2026-12-16T22:18:09Z'
updated_date: '2026-12-16T22:31:27Z'
field_updated_at:
  status: '2026-12-16T22:31:27.766Z'
  content: '2026-12-16T22:31:27.766Z'
labels: []
dependencies: []
references:
  - scripts/build.ts
  - test-bun/compiled-scanner.test.ts
  - CONTRIBUTING.md
modified_files:
  - test-bun/compiled-scanner.test.ts
  - scripts/build.ts
  - CONTRIBUTING.md
ordinal: 783000
workflow_history:
  - at: '2026-12-16T22:18:09Z'
    status: To Do
  - at: '2026-12-16T22:18:26Z'
    from: To Do
    status: In Progress
  - at: '2026-12-16T22:31:27Z'
    from: In Progress
    status: Done
    checked: {ac: [1, 2, 3], dod: [1, 2, 3, 4]}
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Groma 1.0 needs its compiled scanner and embedded map to work with Bun 1.5. A plain ahead-of-time build missed an installed scanner and looked for the guide under the wrong directory. Keep the existing official release pins while preparing the native build.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Bun 1.5 can build the native CLI ahead of time with the same verified target runtime. The current pinned build still works.
- [x] #2 A standalone CLI loads an installed scanner and its dependencies, reads the shipped guide, and serves the embedded map from outside the checkout.
- [x] #3 Measure the effect of trimming, check that packaged and interactive flows work and document the runtime choices.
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
1. Retain the current verified runtime and bytecode build, and select AOT for native Bun 1.5 builds. Allow installed scanner code and set the source root for embedded files.
2. Compare trimmed and untrimmed builds with an installed scanner, guides, native watcher, map, export and terminal. Extend compiled coverage for missing assets.
3. Document the build choice and verify both runtimes, the full project check and package behavior.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
With the Bun 1.5 preview at 8b504fbb8 the compiled test reproduced three failures. Without disk imports the scanner missed its file. Without the source root the embedded guide was missing. With trimming, scanner dependencies could not load node:vm, node:v8 or node:http2. The scan exited successfully with zero elements. The new test checks file ownership and reads the guide outside the checkout. It passed on both runtimes. The pinned project check passed 29 Node and 1,031 Bun tests with 67 skips. The preview also passed 1,031 Bun tests with 67 skips. Verified npm install, terminal, native file events, map refresh, static export, duplicate detection and TypeScript and R scans. Built macOS and Linux ARM64 and tested the Linux x64 baseline build under emulation. Code Hygiene reported no findings in changed lines.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Native Bun 1.5 builds use AOT with installed scanners and embedded guides. Trimming remains off because removing modules broke scanner imports for a saving of 1.0 MB in the macOS ARM64 npm package. Scanning 64 TypeScript files used 92 MB peak process memory versus 124 MB with 1.5 bytecode. The verified release pin is unchanged.
<!-- SECTION:FINAL_SUMMARY:END -->
