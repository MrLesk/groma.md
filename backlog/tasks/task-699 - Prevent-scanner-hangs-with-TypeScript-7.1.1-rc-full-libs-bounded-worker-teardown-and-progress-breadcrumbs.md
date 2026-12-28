---
id: TASK-699
title: >-
  Prevent scanner hangs with TypeScript 7.1.1-rc full libs, bounded worker
  teardown, and progress breadcrumbs
status: Done
assignee:
  - '@antigravity'
created_date: '2026-12-09T21:55:36Z'
updated_date: '2026-12-09T22:33:01Z'
labels: []
dependencies: []
references:
  - package.json
  - packages/scanner/src/index.ts
  - plugins/scanners/typescript/build.ts
  - plugins/scanners/typescript/src/compiler.ts
  - plugins/scanners/typescript/src/source-analysis.ts
  - src/scanner/registry.ts
  - src/scanner/source-watch.ts
  - src/scanner/session.ts
  - src/viewers/web/startup/progress.ts
  - docs/scanners/creating-a-plugin.md
modified_files:
  - package.json
  - plugins/scanners/typescript/package.json
  - patches/typescript@7.1.0-beta.patch
  - bun.lock
  - patches/typescript@7.1.1-rc.patch
  - plugins/scanners/typescript/build.ts
  - packages/scanner/package.json
  - packages/scanner/src/index.ts
  - plugins/scanners/worker-process.ts
  - plugins/scanners/typescript/src/compiler.ts
  - plugins/scanners/typescript/src/source-analysis.ts
  - plugins/scanners/typescript/src/graph.ts
  - plugins/scanners/typescript/src/scan.ts
  - plugins/scanners/typescript/src/index.ts
  - plugins/scanners/typescript/src/structure.ts
  - plugins/scanners/project-scanner.ts
  - plugins/scanners/go/package.json
  - plugins/scanners/go/src/adapter.ts
  - plugins/scanners/rust/package.json
  - plugins/scanners/rust/src/index.ts
  - plugins/scanners/swift/package.json
  - plugins/scanners/swift/src/index.ts
  - plugins/scanners/dart/package.json
  - plugins/scanners/dart/src/worker.ts
  - plugins/scanners/dart/src/index.ts
  - src/scanner/registry.ts
  - src/scanner/source-watch.ts
  - src/scanner/session.ts
  - src/viewers/web/startup/progress.ts
  - docs/scanners/creating-a-plugin.md
  - test-bun/typescript-workspace.test.ts
  - test-bun/scanner-session.test.ts
  - groma/systems/groma-md/containers/cli/components/scanner-project-support.md
priority: high
type: bug
ordinal: 733000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
GitHub issue #251 reproduced a permanent 0% CPU hang in groma scan and groma web on Bun projects with @types/bun. Packaged @groma/scanner-typescript copied only lib.d.ts without the 116 referenced lib.*.d.ts files, triggering a nil-pointer panic in tsgo 7.1.0-beta that poisoned checkerPool.mu and deadlocked await program.dispose() while api.close() never killed the child process. Across scanners, Groma needs bounded child-process teardown on error or session close without imposing a fixed scan-duration timeout on huge repositories, plus live subproject progress breadcrumbs so long scans visibly advance.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 TypeScript is upgraded to 7.1.1-rc with its GOMEMLIMIT env patch and packaged @groma/scanner-typescript ships all lib*.d.ts files and scans Bun @types/bun imports without hanging
- [x] #2 TypeScript program cleanup skips or bounds program.dispose() on compiler errors and force-reaps wedged tsc worker processes on close within the teardown grace window
- [x] #3 Groma core passes ScanContext (AbortSignal and reportProgress) to scanners, aborts in-flight scans when watchers or sessions close, and child-process scanners share bounded process-tree teardown
- [x] #4 Multi-project scans emit subproject progress breadcrumbs through ScanEvent and groma web startup-events without altering scannerNames when no detail is reported
- [x] #5 bun run check passes across linting, typechecking, and test suites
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
1. Upgrade typescript to 7.1.1-rc in root package.json and plugins/scanners/typescript/package.json (bumping @groma/scanner-typescript to 0.2.7), recreate patches/typescript@7.1.1-rc.patch for options.env (removing patches/typescript@7.1.0-beta.patch), and run bun install.
2. Update plugins/scanners/typescript/build.ts to copy tsc and every *.d.ts file from @typescript/typescript-<platform>/lib into dist/<platform>/.
3. Add ScanContext ({ signal?: AbortSignal; reportProgress?(detail: string): void }) to @groma/scanner (packages/scanner/src/index.ts, bumping @groma/scanner to 0.2.5) and create shared plugins/scanners/worker-process.ts providing terminateChildProcess and bindAbortTeardown for bounded process-tree cleanup without imposing a fixed active-scan timeout.
4. Update plugins/scanners/typescript (compiler.ts, source-analysis.ts, graph.ts, scan.ts, index.ts, structure.ts) plus sibling child-process scanners (project-scanner.ts for go, rust, swift, dart) to report subproject progress, abort workers on signal, skip or bound program.dispose() after compiler failures, and force-reap wedged worker processes via terminateChildProcess.
5. Thread AbortSignal and progress events through src/scanner/registry.ts, src/scanner/source-watch.ts (aborting in-flight scans on watcher close), src/scanner/session.ts, and src/viewers/web/startup/progress.ts, and document ScanContext in docs/scanners/creating-a-plugin.md.
6. Extend test-bun/typescript-workspace.test.ts and test-bun/scanner-session.test.ts:
   - Packaged TypeScript libs + @types/bun + poisoned dispose recovery test (Authority: user request and #251 failure; Wrong result detected: missing lib.*.d.ts in packaged scanner or hang in program.dispose()/api.close() on checker panic; Gap: existing workspace tests run unbundled without @types/bun and only test happy-path dispose).
   - Cross-scanner progress breadcrumbs + abort teardown test (Authority: approved cross-scanner ScanContext and bounded teardown contract; Wrong result detected: progress detail missing from ScanEvent/startupUpdate or watcher close hanging on a stubborn child process; Gap: scanner-session.test.ts only covers start/end events with in-memory promises).
7. Run bun run check, codehygiene, and simplicity/quality/complexity reviews.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Verification and reviews:
- NO_COLOR=1 bun run check passed on the final simplified tree (Biome lint 0 warnings on touched files, scrollbar lint passed, tsc --noEmit on TypeScript 7.1.1-rc passed, Node and Bun test suites passed with 990 pass, 0 fail, 25016 expect() calls).
- codehygiene run across all touched TypeScript files (0 squiggles on modified lines; extracted remainingLooseFiles in plugins/scanners/typescript/src/source-analysis.ts and GoRunOptions in plugins/scanners/go/src/adapter.ts).
- Cold simplicity review completed (applied 5 simplifications: unified closeCompilerApi via api.clearSourceFileCache() + client.close(), placed disposeProgramSafely on normal return path in analyzeProject without failure flags, collapsed watchObservations to one watcher-scoped AbortController, converted ScanEvent to a discriminated union, and used context = {} in plugin entry points) and passed targeted simplicity re-review.
- Specification, quality, and full-context complexity reviews passed with 0 blocking findings.
- Non-blocking follow-ups recorded from complexity review: (1) add signal?.throwIfAborted() right after await closeCompilerApi(api, 0) when respawning a tainted worker in source-analysis.ts; (2) mention bounded child-worker teardown in scanner-project-support.md prose; (3) use test.concurrent on the two isolated non-spy tests in typescript-workspace.test.ts and scanner-session.test.ts; (4) mention API.client.process alongside the patches/typescript@7.1.1-rc.patch SDK upgrade note in compiler.ts.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Resolved #251 and added cross-scanner bounded worker teardown and subproject progress breadcrumbs without imposing a fixed active-scan timeout on large repositories. Upgraded typescript to 7.1.1-rc with its recreated GOMEMLIMIT env patch, bundled all 117 standard lib*.d.ts files in @groma/scanner-typescript (0.2.7), skipped or bounded program.dispose() on compiler errors/stalls while force-reaping wedged tsc workers via terminateChildProcess, and added ScanContext (AbortSignal + reportProgress) across @groma/scanner (0.2.5), core scan orchestration, groma web startup-events, and child-process scanners (typescript, go, rust, swift, dart). Verified with bun run check (990 passing Bun tests + Node suite), codehygiene, cold simplicity review + re-review, and full-context complexity review.
<!-- SECTION:FINAL_SUMMARY:END -->
