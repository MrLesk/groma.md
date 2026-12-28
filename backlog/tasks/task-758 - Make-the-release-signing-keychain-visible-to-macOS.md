---
id: TASK-758
title: Make the release signing keychain visible to macOS
status: Done
assignee:
  - '@codex'
created_date: '2026-12-19T06:21:41Z'
updated_date: '2026-12-19T06:24:59Z'
labels: []
dependencies: []
references:
  - scripts/sign-macos.sh
modified_files:
  - scripts/sign-macos.sh
ordinal: 790000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The 1.0.0 Mac release uses the same signing step that failed on both Backlog runners. The temporary keychain must be searchable during signing without retaining credentials.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The signing keychain is visible to macOS for the signing step and removed on exit without losing existing entries.
- [x] #2 Developer ID selection, strict verification and Apple notarization remain required.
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
1. Add the temporary signing keychain to the user search list while keeping existing entries.
2. Keep the exact Developer ID choice, strict verification and notarization requirements.
3. Verify with a disposable keychain and review the hosted Mac release result.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Default signing lookup missed the disposable test identity until its keychain appeared in the user search list. With the new script a local test fixture signed a Mach-O executable, verified it strictly, checked that the ZIP contained those same bytes, and exercised accepted and rejected notary responses with a simulated Apple service. Both paths restored the search list and removed temporary files. bash -n, plutil, codehygiene and bun run check passed (29 Node tests, 1,034 Bun tests, 68 skipped). Release-only change with no public contract changes. The hosted release tests the real certificate.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Register the temporary signing keychain while using the validated Developer ID fingerprint. Keep strict signature verification, the Apple acceptance check and cleanup on failure. Verify live signing in the protected release job.
<!-- SECTION:FINAL_SUMMARY:END -->
