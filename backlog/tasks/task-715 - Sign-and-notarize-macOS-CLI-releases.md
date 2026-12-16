---
id: TASK-715
title: Sign and notarize macOS CLI releases
status: Done
assignee:
  - '@codex'
created_date: '2026-12-13T18:08:31Z'
updated_date: '2026-12-13T18:58:02Z'
field_updated_at:
  status: '2026-12-13T18:58:02.549Z'
  content: '2026-12-13T18:58:02.549Z'
labels: []
dependencies: []
references:
  - .github/workflows/release.yml
  - CONTRIBUTING.md
  - scripts/sign-macos.sh
  - scripts/macos-entitlements.plist
modified_files:
  - scripts/macos-entitlements.plist
  - scripts/sign-macos.sh
  - .github/workflows/release.yml
  - CONTRIBUTING.md
type: chore
ordinal: 749000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
People who install the Apple Silicon CLI from npm or GitHub need macOS to verify its publisher. The current Bun build is distributed with only its build-time signature.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The existing macOS CLI release and CLI publish recovery paths sign the executable with a Developer ID Application certificate and require Apple notarization.
- [x] #2 Signature verification, launch checks and an Accepted result precede upload of the same CLI for npm, GitHub downloads and checksums.
- [x] #3 Maintainers have credential setup instructions. Pull requests, CLI checks, scanner jobs and non-Mac targets need no Apple credentials.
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
1. Sign the Apple Silicon CLI on release and publish recovery before the existing artifact upload. Only publishing Mac builds use the tag-restricted macos-signing environment.
2. Use a disposable keychain, hardened runtime and secure timestamp. Enable Bun JIT and support the native file watcher. Verify the signature and require an Accepted result for a ZIP of the exact executable. Remove temporary credentials on exit.
3. Run the existing native and npm launch test on the signed CLI. Document Apple setup and verify with local release builds and repository checks.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Scope confirmed by the maintainer: only the main Apple Silicon CLI. With just the JIT entitlement the hardened CLI failed to load @parcel/watcher due to a different signing team. Allowing third-party libraries made the native and npm checks pass.

Tested the signing flow on macOS with Bun 1.4.4. A temporary local identity exercised keychain import, signature replacement, strict verification and cleanup. The ZIP contained just the signed executable. Simulated Apple responses verified the acceptance gate. Each missing secret blocked signing. The test binary stayed byte-identical after npm packing and unpacking. ShellCheck and plutil passed. The release workflow parsed with no new actionlint diagnostics. Existing parallel steps are unsupported by actionlint. A simulated rejection blocked upload and retrieved the notary log. The native and npm launch check passed on the test-signed binary. bun run check passed with 29 Node and 996 Bun tests, 67 skipped. Codehygiene found no issues in the script. The macos-signing environment allows only v*.*.* tags. Live Developer ID verification requires Apple credentials.

The protected macos-signing environment has all five secrets and allows only tags matching v*.*.*. Ran the release script on an Apple Silicon build with the real Developer ID and team key. Apple returned Accepted with zero issues. The ticket matched the signed executable. Online codesign verification, the native and npm launch check, and SHA256SUMS passed. The local GitHub asset and unpacked npm package contained identical bytes.

The non-publishing GitHub run reached the build jobs but waited for unpublished scanner versions. I cancelled that run and used the released v0.8.0 scanner manifests for local verification. No scanner packages or releases were published.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
The Apple Silicon CLI now requires Developer ID signing, Apple acceptance and launch checks before a release or publish recovery can upload it. The same signed binary goes to GitHub and npm. The release script passed live Apple verification locally. The first release tag after merge will exercise the protected GitHub job.
<!-- SECTION:FINAL_SUMMARY:END -->
