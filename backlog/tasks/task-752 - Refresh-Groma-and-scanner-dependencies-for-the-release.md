---
id: TASK-752
title: Refresh Groma and scanner dependencies for the release
status: Done
assignee:
  - '@codex'
created_date: '2026-12-17T06:49:07Z'
updated_date: '2026-12-17T07:34:25Z'
field_updated_at:
  status: '2026-12-17T07:34:25.793Z'
  content: '2026-12-17T07:34:25.793Z'
labels: []
dependencies: []
references:
  - package.json
  - plugins/scanners/typescript/src/compiler.ts
  - examples/scanner/package.json
  - examples/scanner/README.md
  - scripts/build.ts
  - test-bun/python-scanner.test.ts
modified_files:
  - bun.lock
  - docs/scanners/cobol/index.md
  - docs/scanners/dart/index.md
  - docs/scanners/fresh-checkout-validation.md
  - docs/scanners/kotlin/index.md
  - docs/scanners/python/index.md
  - docs/scanners/r/index.md
  - package.json
  - plugins/scanners/ada/package.json
  - plugins/scanners/angular/package.json
  - plugins/scanners/c/package.json
  - plugins/scanners/cobol/THIRD-PARTY-NOTICES.txt
  - plugins/scanners/cobol/build.ts
  - plugins/scanners/cobol/package.json
  - plugins/scanners/cobol/src/index.ts
  - plugins/scanners/cpp/package.json
  - plugins/scanners/csharp/dotnet/Groma.CSharpScanner.csproj
  - plugins/scanners/csharp/dotnet/packages.lock.json
  - plugins/scanners/csharp/dotnet/test/Groma.CSharpScanner.Tests.csproj
  - plugins/scanners/csharp/package.json
  - plugins/scanners/dart/package.json
  - plugins/scanners/dart/src/index.ts
  - plugins/scanners/dart/worker/pubspec.lock
  - plugins/scanners/dart/worker/pubspec.yaml
  - plugins/scanners/elixir/package.json
  - plugins/scanners/go/build.ts
  - plugins/scanners/go/package.json
  - plugins/scanners/go/worker/go.mod
  - plugins/scanners/go/worker/go.sum
  - plugins/scanners/go/worker/main.go
  - plugins/scanners/kotlin/THIRD-PARTY-NOTICES.txt
  - plugins/scanners/kotlin/build.ts
  - plugins/scanners/kotlin/package.json
  - plugins/scanners/mojo/package.json
  - plugins/scanners/mql5/package.json
  - plugins/scanners/python/THIRD-PARTY-NOTICES.txt
  - plugins/scanners/python/package.json
  - plugins/scanners/r/build.ts
  - plugins/scanners/r/package.json
  - plugins/scanners/react/package.json
  - plugins/scanners/ruby/package.json
  - plugins/scanners/rust/native/Cargo.lock
  - plugins/scanners/rust/native/Cargo.toml
  - plugins/scanners/rust/native/src/scan.rs
  - plugins/scanners/rust/package.json
  - plugins/scanners/vue/package.json
  - plugins/scanners/vue/src/index.ts
  - src/architecture-reader.ts
  - src/curate-rename.ts
  - src/curate.ts
  - src/markdown-emitter.ts
  - src/project-profile.ts
  - test-bun/cobol-scanner.test.ts
  - test-bun/editing.test.ts
  - test-bun/filesystem-access.test.ts
  - plugins/scanners/rust/upstream-licenses.json
  - examples/scanner/package.json
  - examples/scanner/README.md
  - scripts/build.ts
  - test-bun/python-scanner.test.ts
ordinal: 785000
workflow_history:
  - at: '2026-12-17T06:49:08Z'
    status: To Do
  - at: '2026-12-17T06:49:18Z'
    from: To Do
    status: In Progress
  - at: '2026-12-17T07:14:48Z'
    from: In Progress
    status: Done
    checked: {ac: [1, 2, 3, 4], dod: [1, 2, 3, 4]}
  - at: '2026-12-17T07:22:54Z'
    from: Done
    status: In Progress
  - at: '2026-12-17T07:34:25Z'
    from: In Progress
    status: Done
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Several core, development and scanner libraries have newer stable releases. The update needs to preserve installed scanner behavior, project recognition and viewer output while respecting the independently published packages.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Check core and scanner libraries for stable updates, apply reasonable upgrades and record specific reasons for held versions.
- [x] #2 Preserve the scanner and viewer contracts, including the TypeScript compiler APIs in use.
- [x] #3 Synchronize affected package versions, lock files and shipped scanner metadata without changing the root version or the official Bun pin.
- [x] #4 Verify supported flows with focused scanner checks, repository checks and package builds.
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
1. Compare core, scanner and native worker dependencies with upstream releases. Check compiler, parser and platform constraints.
2. Upgrade compatible libraries and adapt any changed APIs, preserving package boundaries. Update the version of each scanner whose published content changes.
3. Verify the affected scanners and both viewers, the clean install, repository checks and release packages. Record held versions and evidence.

4. Check the standalone scanner authoring example against the published scanner contract and verify the documented workflow outside the workspace.

5. Reproduce the OpenTUI Linux build failure with the pinned runtimes. Match its native library to the supported Linux targets, verify the binaries, and check the native package licenses before publishing.

6. Investigate the macOS Python worker timeout. Check scan and outline independently with identical inputs and assertions, retaining the existing test-runner settings.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Checked 54 external npm declarations across Groma and its scanners and 37 native or build inputs. Updated 11 root and 17 scanner npm declarations and 25 native inputs. Refreshed the compatible indirect dependencies, including ws 8.23.3 under Pyodide. A frozen install and bun audit passed.

Kept Bun and its types at 1.4.4. Stable TypeScript 7.0.2 has neither the classic compiler entry points used by JavaScript, React, Angular and Vue (6.0.3) nor the same typescript/async path used by the patched 7.1.1-rc scanner. Kept the test references Microsoft.Build.Framework and Microsoft.NET.StringTools at 18.9.6. Newer paired versions require .NET 11 for StringTools, confirmed by a build warning on .NET 10.

Comark moved its frontmatter parser to a plugin. R now bundles the renamed WebAssembly runtime. Kotlin needed reflection during compilation and java.management in the runtime. Verified Maven and GitHub package digests, updated third-party notices and included the two new objc2 packages in the Rust notice generator. Two COPY statements on one line still hit the documented parser limitation in COBOL 2.6.0.

Compared all 25 scanner versions with npm and advanced the patch for 17 packages with shipped changes. React only changed development types. Its package builder strips them. Root version and release pins are unchanged. No publication was performed.

On macOS arm64, bun run check passed with 29 Node and 1,073 Bun tests. The 26 opt-in checks are separate. Ran 18 fresh-checkout package checks, the R scanner suite, 31 .NET tests, Dart analysis and eight compiled CLI and installation tests. Verified the terminal map, help, resize and Ctrl+C. Both the pinned runtime and the 1.5 preview passed the paired browser shutdown tests. No blocking findings on changed lines in readability and package reviews.

The standalone example adds one more dependency outside the workspaces. Updated its published @groma/scanner contract from 0.1.0 to 0.2.5. A clean copy outside the checkout installed and built with scripts disabled, recorded the two expected sources, then added the .mjs input and a new JavaScript file as documented.

Linux CI exposed an extra optional import in OpenTUI. Reproduced the missing musl package locally. Our verified Linux runtimes use glibc. The build now selects that library when bundling. Both Linux x64 and arm64 executables contained their matching native library. Selected OpenTUI 0.8.0, the latest MIT-only native packages. Newer packages add FFmpeg for video, which the viewer does not use.

The macOS run timed out during a combined Python warning check. Six previous runs took 8 to 17 seconds. Eight local comparisons per parser version showed similar medians of about 1.5 seconds per operation. Scan and outline now report separate results, each with a fresh project, empty PATH, the same assertions and the same runner settings. Both passed together. A Maven HTTP 429 also interrupted the first Linux x64 package build.

Final local checks passed with Bun 1.4.4. The repository checks passed 29 Node and 1,074 Bun tests. The 26 opt-in tests remain separate. The pinned build and the 1.5 preview each passed eight compiled CLI and installation tests, terminal checks and six shutdown cases. Bun and the two NuGet project audits reported no findings. The updated build and tests passed code review.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Updated 54 of 92 Groma dependency declarations and build inputs, including the scanner example. Prepared 17 scanner package versions. Preserved the Bun pin, compiler APIs and the MIT-only terminal library. Verified the Linux builds, scanner and viewer behavior and the compiled CLI locally. The release workflow publishes the scanner packages.
<!-- SECTION:FINAL_SUMMARY:END -->
