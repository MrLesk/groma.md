---
id: TASK-792
title: Update the Scala scanner worker to Scala 3.10.1
status: Done
assignee:
  - '@codex'
created_date: '2026-12-28T19:59:37Z'
updated_date: '2026-12-28T20:09:15Z'
field_updated_at:
  content: '2026-12-28T20:09:15.404Z'
  status: '2026-12-28T20:09:15.404Z'
labels: []
dependencies: []
references:
  - plugins/scanners/scala/worker/build.sbt
  - plugins/scanners/scala/worker/src/main/scala/md/groma/scanner/Scan.scala
modified_files:
  - plugins/scanners/scala/worker/build.sbt
  - plugins/scanners/scala/THIRD-PARTY-NOTICES.txt
  - docs/scanners/scala/index.md
  - plugins/scanners/scala/package.json
  - bun.lock
type: enhancement
ordinal: 808000
workflow_history:
  - at: '2026-12-28T19:59:41Z'
    status: In Progress
  - at: '2026-12-28T20:09:15Z'
    from: In Progress
    status: Done
    checked: {ac: [1, 2], dod: [1, 2, 3, 4]}
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Refresh the Scala compiler used to build the scanner and verify what the bundled parser can read.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Build and test the packaged scanner using Scala 3.10.1 and the latest stable compatible Scalameta.
- [x] #2 Identify the parser dialect separately from the build compiler and update the package notices.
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
Check available Scalameta dialects and current dependency pins. Build with the stable patch and use existing scanner cases to check declarations and calls. Document the parser limit without implying that a build compiler adds grammar support.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Built the package with Scala 3.10.1. The published Scalameta 4.17.4 jar exposes named Scala dialects through Scala39. The previous and updated Scala license and notice texts match. Both packaged scanner tests passed with 37 assertions and bun run check passed. The build file was reviewed as Scala because codehygiene skips the sbt suffix.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Updated the build compiler and scanner package. The scanner guide distinguishes the worker compiler from Scalameta’s available source dialect.
<!-- SECTION:FINAL_SUMMARY:END -->
