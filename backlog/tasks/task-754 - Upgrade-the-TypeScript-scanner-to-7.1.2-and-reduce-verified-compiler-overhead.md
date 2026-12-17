---
id: TASK-754
title: Upgrade the TypeScript scanner to 7.1.2 and reduce verified compiler overhead
status: Done
assignee:
  - '@codex'
created_date: '2026-12-17T22:55:57Z'
updated_date: '2026-12-17T23:14:45Z'
field_updated_at:
  content: '2026-12-17T23:14:45.676Z'
  status: '2026-12-17T23:14:45.676Z'
labels: []
dependencies: []
references:
  - typescript-scanner
  - plugins/scanners/typescript/src/compiler.ts
  - plugins/scanners/typescript/package.json
modified_files:
  - package.json
  - patches/typescript@7.1.1-rc.patch
  - patches/typescript@7.1.2.patch
  - plugins/scanners/typescript/package.json
  - plugins/scanners/typescript/src/compiler.ts
  - bun.lock
  - test-bun/typescript-source-usage.test.ts
  - plugins/scanners/typescript/src/native-checker.ts
  - plugins/scanners/typescript/src/source-operations.ts
  - plugins/scanners/typescript/src/source-usage.ts
  - plugins/scanners/typescript/src/source-imports.ts
  - plugins/scanners/typescript/src/source-analysis.ts
type: enhancement
ordinal: 787000
workflow_history:
  - at: '2026-12-17T22:55:58Z'
    status: In Progress
  - at: '2026-12-17T23:14:45Z'
    from: In Progress
    status: Done
    checked: {ac: [1, 2, 3], dod: [1, 2, 3, 4]}
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
TypeScript 7.1.2 is stable. Groma still packages the 7.1.1 release candidate, including a worker memory patch and bounded shutdown. Compare both builds on real projects and keep only measured improvements that preserve scan evidence.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The TypeScript scanner uses the 7.1.2 SDK and matching bundled native worker, standard libraries and compiler memory controls.
- [x] #2 The packaged scanner preserves source, operation, call and HTTP evidence on Backlog and Groma except for separately reproduced corrections.
- [x] #3 Measured results support any scanner optimizations, and project checks pass.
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
1. Pin both the SDK and compiler worker to 7.1.2. Keep the per-process memory limit and bounded cleanup. Prepare scanner 0.2.8.
2. Share symbol, alias and shorthand answers within each program. Ask TypeScript for the files in each partial project before loading source trees. Preserve scanner order and cross-project imports.
3. Resolve used import nodes directly. Both old and new compilers falsely linked a same-text property key to globals.ts. The usage test covered property names only, so add one matching string key and an ambient declaration to the existing matrix.
4. Check the package, compare evidence on fixed repositories, measure worker traffic and scan time, and run the complete repository checks.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Reproduced the false link on 7.1.1-rc and stock 7.1.2. An entry importing ./target.ts and reading modules["./target.ts"] also reported the file declaring the property. Also reproduced with a registry re-export, where the entry incorrectly acquired a direct edge to the implementation.

The prepared symbol table also had two reads for the same identifier at each declaration lookup (54,387 in Backlog, 60,503 in Groma). Pass the symbol directly. Keep matching import nodes and resolving their files together to avoid a second full syntax-tree walk.

The new import case failed on the old scanner with a second link to globals.ts and passed after the change. No new public contract. The scanner follows the used imports described in docs/scanners/typescript/index.md.

Compared the previous package, a version-only upgrade and the optimized build. Excluding engineVersion, serialized observations and both real import graphs matched. Backlog 23a38c50 had 401 files, 2,272 imports and 34,584 invocations. Groma 68480b21 had 599 files, 2,348 imports and 36,160 invocations. A 24-config fixture with 60 files each and one shared import retained all 1,440 edges. Program.getSourceFile calls fell from 34,584 to 1,464.

TypeScript 7.1.2 timing counters with identical inputs showed 499 to 375 worker requests and 118.4 to 97.8 MB received on Backlog, 590 to 444 and 172.0 to 134.1 MB on Groma. The shared checker eliminated 33,635 and 49,506 repeated symbol queries respectively. Prepared names still used batches of at most 32,768.

A frozen install, all 29 focused tests, the isolated TypeScript package test and a CLI scan plus rescan passed. On macOS arm64, verified the packaged 7.1.2 worker and all 116 declaration files against the installed package. The default and overridden GOMEMLIMIT reached only the child and it exited cleanly. bun run check passed with 29 Node and 1,033 Bun tests, 68 skips and 5 unrelated lint warnings. Code Hygiene reported no findings in the changed lines.

Six interleaved runs per build on macOS arm64, timing the packaged scan with profiling off. Median milliseconds for 7.1.1-rc, stock 7.1.2 and this change were 2110 / 2087 / 2058 on Backlog, 2571 / 2733 / 2275 on Groma and 382.5 / 375.5 / 264.5 on the 24-project fixture. Treat small time differences as noise. Peak process memory varied. Two separate forced-GC checks after entry analysis showed about 169 MB of retained JavaScript heap versus 167 MB on Backlog and 200–201 MB versus 202 MB on Groma with stock 7.1.2.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Prepared @groma/scanner-typescript 0.2.8 with TypeScript 7.1.2. Reuse compiler answers within each program, avoid requesting unrelated source files and resolve actual import nodes to prevent false links. The real-project comparisons preserved all 4,620 imports. Both used about a quarter fewer worker requests. Repository checks and the fresh-checkout package test passed. Publication is separate.
<!-- SECTION:FINAL_SUMMARY:END -->
