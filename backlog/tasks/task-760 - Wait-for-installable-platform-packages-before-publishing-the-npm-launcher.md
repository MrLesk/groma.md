---
id: TASK-760
title: Wait for installable platform packages before publishing the npm launcher
status: Done
assignee:
  - '@codex'
created_date: '2026-12-19T08:01:47Z'
updated_date: '2026-12-19T08:08:51Z'
field_updated_at:
  status: '2026-12-19T08:08:36.465Z'
  content: '2026-12-19T08:08:51.190Z'
labels: []
dependencies: []
references:
  - .github/workflows/release.yml
  - scripts/package-cli.ts
  - docs/scanners/publishing.md
modified_files:
  - .github/workflows/release.yml
  - docs/scanners/publishing.md
type: bug
ordinal: 792000
workflow_history:
  - at: '2026-12-19T08:01:47Z'
    status: In Progress
  - at: '2026-12-19T08:08:36Z'
    from: In Progress
    status: Done
    checked: {ac: [1, 2, 3], dod: [1, 2, 3, 4]}
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
During the Groma 1.0.0 release npm made the launcher available before all the native downloads worked. A fresh install could succeed while groma failed to start. An accepted npm publish request alone cannot tell the release workflow when users can install the binary.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Before publishing the launcher, all five platforms must install the exact package version from npm and run a binary that reports the release version.
- [x] #2 Delayed packages get bounded retries. A timeout, broken executable or version mismatch blocks the launcher. Retrying verification does not repeat successful package publications.
- [x] #3 The same checks protect a normal release and manual publication. Build-only checks and scanner-only runs do not need unpublished CLI packages to exist on npm.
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
Share the five build targets across packaging and verification. After platform publication, each native runner installs the tagged version from npm and checks the executable. Gate the launcher on all five checks and keep the build-only and scanner-only paths independent of public CLI downloads.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
The original workflow published the launcher as soon as npm accepted all platform uploads. It never tried to download those packages. The new job is separate so rerunning failed checks leaves successful package publications alone. An npm delay of more than 12 minutes during 1.0.0 justified 60 attempts at 15-second intervals.

The workflow script installed and ran 1.0.0 from npm on macOS ARM64 and Linux ARM64 and x64. Both Windows archives contained the matching executable. A local registry first returned 404 for metadata, then for the download. The third attempt passed after two real waits. Missing files, incorrect versions and nonzero exits stopped immediately. Simulating a permanent failure counted 60 attempts and 59 waits.

Evaluated 11 workflow cases with the GitHub Actions expression library, including a failed check that allowed publication under the old condition. All cases passed with the new condition. The repository check passed with 29 Node and 1,034 Bun tests, 68 skips and no failures. Reviewed the workflow and release instructions manually and ran codehygiene on the extracted shell.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
The npm launcher waits for all five platform packages to install and report the release version. The publishing guide explains how to retry a delayed download without repeating successful uploads. A live publication will first use the checks on the next release.
<!-- SECTION:FINAL_SUMMARY:END -->
