---
id: TASK-793
title: Build the Dart scanner with Dart 3.14.5
status: Done
assignee:
  - '@codex'
created_date: '2026-12-28T19:59:42Z'
updated_date: '2026-12-28T20:11:17Z'
field_updated_at:
  content: '2026-12-28T20:11:17.681Z'
  status: '2026-12-28T20:11:17.681Z'
labels: []
dependencies: []
references:
  - plugins/scanners/dart/build.ts
  - plugins/scanners/dart/worker/pubspec.yaml
  - .github/workflows/ci.yml
  - .github/workflows/release.yml
modified_files:
  - plugins/scanners/dart/build.ts
  - plugins/scanners/dart/worker/pubspec.yaml
  - plugins/scanners/dart/worker/pubspec.lock
  - .github/workflows/ci.yml
  - .github/workflows/release.yml
  - docs/scanners/dart/index.md
  - plugins/scanners/dart/package.json
  - bun.lock
type: enhancement
ordinal: 808000
workflow_history:
  - at: '2026-12-28T19:59:45Z'
    status: In Progress
  - at: '2026-12-28T20:11:17Z'
    from: In Progress
    status: Done
    checked: {ac: [1, 2], dod: [1, 2, 3, 4]}
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Keep local packaging, CI and release builds on the same stable Dart SDK.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The scanner builds with the pinned Dart 3.14.5 SDK, a locked compatible analyzer and current third-party notices.
- [x] #2 CI, release and maintainer instructions agree on that SDK and existing packaged scanner cases pass.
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
Check the analyzer and the active language version, regenerate its lock with the pinned SDK, and validate the actual package against the existing Dart fixtures. Update only the SDK-dependent build, checks, release and documentation.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Verified the Dart archive checksum. Dart 3.14.5 reported no outdated dependencies, and pub get changed just the SDK line in the lock. The package built with --enforce-lockfile and the packaged scanner case passed all 29 assertions. bun run check passed. The build, CI, both release steps and documentation agree. The readability check found no changed-line issues.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
The Dart scanner is built with SDK 3.14.5. The analyzer stays at 14.8.0 and each project keeps its declared language version.
<!-- SECTION:FINAL_SUMMARY:END -->
