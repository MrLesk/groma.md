---
id: TASK-757
title: Upgrade Bun to 1.5.0 for trimmed release builds
status: Done
assignee:
  - '@claude'
created_date: '2026-12-19T00:14:02Z'
updated_date: '2026-12-19T04:47:44Z'
field_updated_at:
  status: '2026-12-19T04:47:44.019Z'
  assignee: '2026-12-19T00:22:31.264Z'
  content: '2026-12-19T04:47:44.019Z'
labels: []
dependencies: []
references:
  - scripts/prepare-bun-runtime.cjs
  - scripts/build.ts
  - .github/workflows/release.yml
  - .github/workflows/ci.yml
modified_files:
  - scripts/prepare-bun-runtime.cjs
  - .github/workflows/ci.yml
  - .github/workflows/release.yml
  - .github/workflows/architecture.yml
  - package.json
  - bun.lock
  - CONTRIBUTING.md
priority: high
ordinal: 789000
workflow_history:
  - at: '2026-12-19T00:14:03Z'
    status: To Do
  - at: '2026-12-19T00:22:31Z'
    from: To Do
    status: In Progress
  - at: '2026-12-19T00:35:32Z'
    checked: {ac: [1, 2], dod: [3, 4]}
  - at: '2026-12-19T04:47:44Z'
    from: In Progress
    status: Done
    checked: {ac: [3, 4]}
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Bun 1.5.0 was released on 2026-12-18. TASK-750 and TASK-751 prepared Bun 1.5 builds that keep bytecode and trim four development tools. The trim offsets Bun 1.5's larger runtime: the macOS ARM64 npm archive is 57.5 MB, against 57.9 MB for 0.8 on Bun 1.4.4 and about 86 MB for an untrimmed Bun 1.5 build. A wider trim breaks Groma: scanners need the embedded Bun command line to install packages and the JIT for the WebAssembly they load from disk, so AOT and full trimming are not options. CI, release, the architecture workflow and packageManager still pin the verified Bun 1.4.4 runtime. CI runs the packaged checks against a host build on three platforms, but only the release workflow builds the five release executables with the verified runtime, so a problem in one of them would first show up while releasing. Alex asked on 2026-12-19 for CI to build them the same way as the release. TASK-628 is the previous runtime upgrade and shows where the runtime is pinned.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Every Bun 1.4.4 pin uses the official 1.5.0 release: CI, release and architecture workflows, the checksum-verified downloader, packageManager and the Bun type definitions, with bun.lock in sync
- [x] #2 A Bun 1.5.0 build keeps bytecode and the trimmed tools, and passes the compiled scanner, scanner installation and npm packaging checks
- [x] #3 CI on pull requests builds each release executable on its release runner the same way as the release and runs the packaged Groma checks
- [x] #4 bun run check passes on Bun 1.5.0, and CI on the pull request passes on every platform and release target
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Acceptance criteria have objective verification evidence.
- [ ] #2 Relevant checks pass and changes remain task-scoped.
- [x] #3 Public contracts or documentation are updated when behavior changes.
- [x] #4 Implementation Plan reflects the final approach; correction history and verification are recorded in Implementation Notes.
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Verify the eight bun-v1.5.0 archive digests used by scripts/prepare-bun-runtime.cjs against the GitHub release asset digests and the release SHASUMS256.txt, then pin version 1.5.0 and those digests in the downloader, keeping its checksum check and exact BUN_VERSION guard.
2. Move every 1.4.4 runtime pin to 1.5.0: BUN_VERSION in ci.yml and release.yml, bun-version in architecture.yml, packageManager and @types/bun in package.json, and bun.lock through bun install on Bun 1.5.0. Keep engines.bun and the CONTRIBUTING minimum while Bun 1.4.4 still reads the lockfile and builds. Leave the validation records under docs/scanners alone.
3. Add a release-build job to ci.yml that builds each release target on its release runner the way release.yml's build job does (trust preparation, Node 26.12.1, setup-bun, all-target install without scripts, verified runtime from prepare-bun-runtime.cjs, bun scripts/build.ts with GROMA_BUILD_TARGET and GROMA_BUILD_OUTFILE) and runs the packaged Groma checks. It keeps the scanner manifests from the checkout instead of the release's published-metadata step, and has no signing, version setting, uploads or publishing. Point the two matrices at each other in comments.
4. Name the CI job in CONTRIBUTING.md next to the existing build-mode explanation.
5. Verify: bun run check on Bun 1.5.0, a host release-style build that keeps bytecode and the selective trim with the packaged checks and the compiled scanner check, executable size, cross-target builds of the other release targets, local YAML validation. Then codehygiene, specification and quality review, commit and push the task branch. AC #3 and #4 wait for the PR CI.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Digests (AC #1): for all eight archives the downloader uses, the bun-v1.5.0 GitHub release asset digests (gh api, release by robobun, published 2026-12-18T22:02:22Z, not draft or prerelease) equal the lines in the release SHASUMS256.txt and the pinned values. The downloaded darwin-aarch64, linux-x64-baseline, windows-x64-baseline, linux-aarch64 and windows-aarch64 archives hash to their pins and keep the <asset>/bun(.exe) member the downloader extracts. The local bun 1.5.0 (9749a871a) is byte-identical to the official darwin-aarch64 executable. Node here is 24.13.0, so prepare-bun-runtime.cjs itself was not run; its guard and checksum check are unchanged.

Pins (AC #1): BUN_VERSION in ci.yml and release.yml, bun-version in architecture.yml, packageManager and @types/bun in package.json, version and digests in prepare-bun-runtime.cjs. bun install on 1.5.0 changed only the @types/bun and bun-types records in bun.lock (lockfileVersion 1, configVersion 0). engines.bun >=1.4.4 and the CONTRIBUTING minimum stay accurate: the verified Bun 1.4.4 runtime runs bun install --frozen-lockfile on this lockfile without changes and still builds (untrimmed, because build.ts trims only on Bun 1.5 or later). docs/scanners validation records are history and unchanged.

Build (AC #2): bun scripts/build.ts on Bun 1.5.0 keeps bytecode (// @bun @bytecode markers in the executable) and the selective trim: with BUN_BE_BUN=1 the executable runs bun pm, install and build, while fmt, lint and check exit 70 as not included and --aot is not available. macOS ARM64 executable 124,652,370 bytes (124.65 MB), npm platform archive 57.49 MB; the Bun 1.4.4 build of the same source is 126.76 MB and 57.88 MB. A release-style build with GROMA_BUILD_TARGET=bun-darwin-arm64 and the verified runtime as GROMA_BUILD_EXECUTABLE_PATH is byte-identical to the host build. Packaged checks (GROMA_TEST_CLI, npm-packaging and scanner-installation, ^packaged Groma) passed 2/2 against both; test-bun/compiled-scanner.test.ts passed. Cross builds of bun-linux-x64-baseline, bun-linux-arm64, bun-windows-x64-baseline and bun-windows-arm64 with their verified runtimes succeed and carry bytecode; only their runners can run them.

CI job: ci.yml release-build matches release.yml build for runners, targets, trust step, setup-bun, install flags, runtime preparation, build and packaged-check steps (compared after parsing both files with Bun.YAML; setup-node uses the literal 26.12.1 that ci.yml already uses). It leaves out the release step that embeds published scanner metadata: on a pull request that step waits up to 30 minutes for npm and then fails whenever a scanner version is raised before release. That is the case today: @groma/scanner-typescript 0.2.8 on main is not on npm. The existing check job still builds a host executable with setup-bun's runtime and runs the same packaged checks; the new job adds the release targets, the verified runtime and the all-target install.

Checks: bun run check on Bun 1.5.0 and Node 24.13.0 passed (Biome 5 warnings and 3 infos in untouched files, tsc 7.1.2 clean with bun-types 1.5.0, Node 29/29, Bun 1033 pass, 68 skip, 0 fail). codehygiene on prepare-bun-runtime.cjs: 0.884, no squiggles; the other changed files are YAML, JSON and Markdown. git diff --check clean. Only CI can prove AC #3 and #4: workflow acceptance by GitHub, the five release-build jobs on their runners, and the check job on all three platforms.

PR #271 CI run 50419901927 on 6ac07207 passed all 9 checks. Each of the five release-build jobs (bun-linux-x64-baseline, bun-linux-arm64, bun-darwin-arm64, bun-windows-x64-baseline, bun-windows-arm64) prepared the verified Bun 1.5.0 runtime, built the standalone binary and passed the packaged Groma checks. The check jobs passed `bun run check` and the standalone and npm command checks on Ubuntu, macOS and Windows. Codex found no issues.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Moved the CI, release and architecture workflows, the checksum-verified downloader, packageManager and the Bun types from Bun 1.4.4 to the official 1.5.0 release, with bun.lock in sync. Builds keep bytecode and trim only the aot, check, fmt and lint tools, because scanners need the embedded Bun command line and the JIT. The trim offsets Bun 1.5's larger runtime: on macOS ARM64 the executable is 124.65 MB (0.8: 126.76 MB) and the npm archive 57.49 MB (0.8: 57.88 MB). A new release-build CI job builds the five release executables on their release runners with the verified runtime and runs the packaged Groma checks. It skips the release's scanner catalog step, which waits for each scanner version to appear on npm. bun run check passes on Bun 1.5.0, and PR CI passed on all three platforms and all five release targets. engines.bun stays at >=1.4.4 because Bun 1.4.4 still builds Groma, untrimmed.
<!-- SECTION:FINAL_SUMMARY:END -->
