---
id: TASK-700
title: >-
  Remove hardcoded 120s worker scanner timeouts and report Rust termination
  diagnostics
status: Done
assignee:
  - '@antigravity'
created_date: '2026-12-09T22:16:14Z'
updated_date: '2026-12-09T22:33:04Z'
labels: []
dependencies: []
references:
  - plugins/scanners/rust/src/index.ts
  - plugins/scanners/rust/src/project.ts
  - plugins/scanners/csharp/src/config.ts
  - plugins/scanners/csharp/src/process.ts
  - plugins/scanners/jvm-worker.ts
  - plugins/scanners/java/src/process.ts
  - plugins/scanners/go/src/adapter.ts
  - plugins/scanners/python/src/index.ts
  - plugins/scanners/cobol/src/index.ts
  - plugins/scanners/nasm/src/preprocess.ts
  - test-bun/rust-workspace.test.ts
modified_files:
  - plugins/scanners/csharp/src/config.ts
  - plugins/scanners/csharp/src/process.ts
  - plugins/scanners/jvm-worker.ts
  - plugins/scanners/java/src/process.ts
  - plugins/scanners/python/src/index.ts
  - plugins/scanners/cobol/src/index.ts
  - plugins/scanners/nasm/src/preprocess.ts
  - plugins/scanners/go/src/adapter.ts
  - plugins/scanners/rust/src/project.ts
  - plugins/scanners/rust/src/index.ts
  - test-bun/rust-workspace.test.ts
  - test-bun/csharp-process.test.ts
  - docs/scanners/rust/index.md
  - docs/scanners/dotnet-csharp/index.md
  - plugins/scanners/csharp/package.json
  - plugins/scanners/java/package.json
  - plugins/scanners/kotlin/package.json
  - plugins/scanners/scala/package.json
  - plugins/scanners/python/package.json
  - plugins/scanners/cobol/package.json
  - plugins/scanners/nasm/package.json
  - plugins/scanners/go/package.json
  - plugins/scanners/rust/package.json
priority: high
type: bug
ordinal: 734000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Worker scanners (rust, csharp, kotlin/scala jvm-worker, java, go, python, cobol, nasm) hardcode a 120-second total-scan deadline that kills healthy scans on large repositories, and @groma/scanner-rust (#200) obscures worker termination reasons and the selected Cargo.toml manifest behind a generic Command failed message.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Worker scanners (rust, csharp, jvm-worker, java, go, python, cobol, nasm) run without a default 120-second wall-clock scan timeout
- [x] #2 Rust and C# scanners honor optional positive-integer settings.timeoutSeconds when explicitly configured and reject invalid values
- [x] #3 Rust scanner failures report the selected repository-relative Cargo.toml manifest, worker stderr, and explicit timeout, exit-code, or signal termination details across scan and readCodeStructure
- [x] #4 bun run check passes across linting, typechecking, and test suites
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
1. Remove the hardcoded 120s default wall-clock timeout from C# (plugins/scanners/csharp/src/config.ts, process.ts, making timeoutSeconds optional and undefined by default), Kotlin/Scala shared JVM worker (plugins/scanners/jvm-worker.ts), Java (plugins/scanners/java/src/process.ts), Go (plugins/scanners/go/src/adapter.ts, plus Infinity maxBuffer and stdin error guard), Python (plugins/scanners/python/src/index.ts), COBOL (plugins/scanners/cobol/src/index.ts), and NASM (plugins/scanners/nasm/src/preprocess.ts).
2. Add optional positive-integer settings.timeoutSeconds parsing in plugins/scanners/rust/src/project.ts (validated in checkRustReadiness) and replace promisify(execFile) in plugins/scanners/rust/src/index.ts with a spawn runner that preserves ScanContext AbortSignal teardown, avoids fixed 64 MiB output truncation and stdin EPIPE crashes, applies optional timeoutSeconds across scan and readCodeStructure, and reports the repository-relative Cargo.toml manifest, stderr, and explicit timeout, exit-code, or signal details.
3. Extend test-bun/rust-workspace.test.ts and test-bun/csharp-process.test.ts:
   - Rust worker timeout, crash/signal diagnostic, and invalid timeoutSeconds validation test (Authority: user request and GitHub issue #200; Wrong result detected: worker killed without naming the Cargo.toml manifest, timeout/signal/exit status, or stderr, or invalid settings.timeoutSeconds silently accepted; Gap: existing rust-workspace and rust-scanner tests only exercise valid source analysis and syntax errors, never worker termination or timeoutSeconds).
   - C# optional timeoutSeconds test (Authority: user request removing hardcoded 120s default; Wrong result detected: parseCSharpSettings({}) defaulting to 120s or explicit timeoutSeconds failing to stop a slow worker; Gap: csharp-process.test.ts only covered early exit on large stdin).
4. Update docs/scanners/rust/index.md and docs/scanners/dotnet-csharp/index.md, bump modified scanner package.json versions (with rust and go already bumped in the working tree alongside TASK-699), re-bundle the local Rust JS adapter, and run bun run check, codehygiene, and specification/quality reviews.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Verification and reviews:
- Zero remaining hardcoded 120s default scan timeouts across plugins/scanners/ (verified via grep across plugins/scanners/*/src/ and plugins/scanners/*.ts).
- NO_COLOR=1 bun run check passed (Biome lint 0 warnings on touched files, scrollbar check passed, tsc --noEmit 7.1.1-rc passed, Node and Bun test suites passed: 990 pass, 67 skip, 0 fail across 183 files).
- cccc cognitive complexity max 8 across all modified functions; codehygiene passed with 0 squiggles on all modified code.
- Specification and quality reviews passed with 0 blocking findings. Note: local cargo was rustc 1.91.1 while native Cargo.toml targets rustc 1.99, so since no native .rs source changed, plugins/scanners/rust/dist/package/src/index.js was re-bundled directly with Bun.build and verified against the packaged Rust adapter tests.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Removed the hardcoded 120-second global wall-clock scan timeout across all worker scanners (rust, csharp, shared kotlin/scala jvm-worker, java, go, python, cobol, nasm) so large repositories scan to completion without premature termination, while preserving optional positive-integer settings.timeoutSeconds on Rust and C# for callers that want an explicit deadline. Fixed GitHub issue #200 in @groma/scanner-rust by streaming worker output without a 64 MiB cap, guarding stdin against early-exit EPIPE, preserving ScanContext AbortSignal teardown, and reporting the selected repository-relative Cargo.toml manifest, worker stderr, and explicit timeout, exit-code, or signal details across scan and readCodeStructure.
<!-- SECTION:FINAL_SUMMARY:END -->
