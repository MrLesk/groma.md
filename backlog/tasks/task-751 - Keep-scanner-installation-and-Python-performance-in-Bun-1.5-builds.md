---
id: TASK-751
title: Keep scanner installation and Python performance in Bun 1.5 builds
status: Done
assignee:
  - '@codex'
created_date: '2026-12-16T22:47:44Z'
updated_date: '2026-12-16T23:00:59Z'
field_updated_at:
  content: '2026-12-16T23:00:59.551Z'
  status: '2026-12-16T23:00:59.551Z'
labels: []
dependencies: []
references:
  - scripts/build.ts
  - test-bun/scanner-installation.test.ts
  - .github/workflows/ci.yml
  - .github/workflows/release.yml
  - CONTRIBUTING.md
  - test-bun/npm-packaging.test.ts
  - test-bun/backlog-lifecycle.test.ts
modified_files:
  - test-bun/scanner-installation.test.ts
  - .github/workflows/ci.yml
  - .github/workflows/release.yml
  - scripts/build.ts
  - CONTRIBUTING.md
  - test-bun/npm-packaging.test.ts
  - test-bun/backlog-lifecycle.test.ts
type: bug
ordinal: 784000
workflow_history:
  - at: '2026-12-16T22:47:44Z'
    status: In Progress
  - at: '2026-12-16T23:00:59Z'
    from: In Progress
    status: Done
    checked: {ac: [1, 2, 3], dod: [1, 2, 3, 4]}
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Follow-up to TASK-750. The Bun 1.5 preview omits the Bun command line in an AOT or fully trimmed executable. The standalone plugin add command then cannot install a registry package. AOT also took about 20 seconds to scan a Python file that took under a second with bytecode.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 A compiled CLI installs a scanner by package name using the user's registry settings. CI and release package checks cover this flow.
- [x] #2 The Bun 1.5 executable keeps bytecode and the embedded package manager while removing unused development tools. Local plugins, Python scanning, guides and the map keep working.
- [x] #3 Keep the official version and digests, document the build choice and compare size and scan time under the same conditions.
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
1. Use the existing authenticated test registry to compare the packaged CLI with the source CLI. Run the package case for each release binary.
2. Retain the package manager and just-in-time compilation in the standalone bytecode build. Compare selective trimming with the full runtime and AOT.
3. Check both runtimes, the Python worker, registry and local scanners, packaging, maps and shutdown. Record the measurements and update the build guidance.

4. Use the archive filename from npm pack in the offline package check. Verify the same install across the supported npm versions.

5. Check both projects against the preview type definitions in disposable checkouts and verify the exit-code assertion on both runtimes.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
The 1.5 package check reproduced two independent failures. Both the AOT and plain trimmed bytecode binaries lacked Bun’s command line. The scoped test registry passed with bytecode retaining cli. On the supported Node 26.13.1 installation, npm 12.2.3 also returned a map from pack --json where npm 11.20.0 returned an array. The package check failed on the filename lookup before installing the archive.

The December 16 Bun 1.5 type preview declares that a process stopped by a signal can have a null exit code. Both tsc and bun --check rejected the existing ps check. Assert that the actual exit code is one of 0 or 1 to keep exactly the same allowed results.

The previous choice in TASK-750 passed tests with local TypeScript and R scanners. Installing by registry name exposed the missing package manager. In Bun 1.5 preview 8b504fbb8, keeping install alone still failed. Keeping cli and removing only the AOT compiler, type checker, formatter and linter preserved registry lookups and downloads. The new packaged test uses the same token-protected local registry as the source test. It failed before the change and passed afterwards. The Python scanner also needs just-in-time compilation for WebAssembly loaded from disk.

The pinned check passed 29 Node and 1,031 Bun tests. The 1.5 preview passed 1,031 Bun tests too. Both runs skipped 68 gated tests, including the new packaged check which ran separately. With the preview declarations, tsc and bun --check passed. All seven package and scanner tests passed with both npm 11.20.0 and 12.2.3. Code Hygiene reported no findings in the changed lines.

Verified compiled scanner dependencies, registry installation, guides, file ownership, static export and live map refresh on macOS and Linux ARM64. The locally signed Mac pair passed all six shutdown cases and released all ten observed ports. Linux x64 emulation verified the baseline CLI, file ownership, guide and package manager command. Cross-built both Windows executables and checked their architectures. Native Windows tests of the preview are still pending.

The macOS ARM64 executable measured 123.70 MB against 176.27 MB with the full 1.5 bytecode runtime. The npm archive measured 56.97 MB against 86.16 MB. Both variants installed the authenticated registry package and read the guide. Owner lookup took 30.64 ms against 30.49 ms across 25 fresh processes. The 64-file TypeScript scan produced 65 records in all 13 trials. AOT took 22.07 seconds for one Python file in the release build. Trimmed AOT exited successfully but created no file owner.

In a direct comparison over 13 fresh Python scans per mode on macOS ARM64, selective trimming took a median 0.80 seconds against 0.84 seconds for full bytecode. Both returned the file owner, saved the sample symbol and reported the expected warning. In the shorter five-way comparison the same prepared build took 1.32 seconds and AOT took 22.07 seconds. The scanner loaded its WebAssembly module at runtime.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Groma 1.0 uses bytecode for scanners that load WebAssembly. Bun 1.5 removes four development tools and retains the command line for scanner installs. Added a packaged registry check for CI and release binaries. The macOS ARM64 npm package was 29.19 MB smaller than full bytecode. The official runtime checksums and pins are unchanged.
<!-- SECTION:FINAL_SUMMARY:END -->
