---
id: TASK-770
title: Use Zulu Java in CI and scanner releases
status: Done
assignee:
  - '@claude'
created_date: '2026-12-24T23:02:21Z'
updated_date: '2026-12-24T23:24:48Z'
field_updated_at:
  content: '2026-12-24T23:24:48.271Z'
  status: '2026-12-24T23:24:48.271Z'
labels: []
dependencies: []
references:
  - .github/workflows/ci.yml
  - .github/workflows/release.yml
modified_files:
  - .github/workflows/ci.yml
  - .github/workflows/release.yml
type: chore
ordinal: 793000
workflow_history:
  - at: '2026-12-24T23:02:22Z'
    status: In Progress
  - at: '2026-12-24T23:07:36Z'
    checked: {ac: [2]}
  - at: '2026-12-24T23:24:48Z'
    from: In Progress
    status: Done
    checked: {ac: [1], dod: [1, 2, 3, 4]}
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
CI and the release workflow install Temurin 27 through api.adoptium.net. Adoptium took that service offline on 2026-12-24 while it investigates a security incident and gives no return date, so no pull request can be checked and no scanner package can be built. Azul Zulu is another build of OpenJDK 27 that actions/setup-java supports. The COBOL, Java, Kotlin and Scala scanner packages contain a runtime made from this JDK, so CI and releases use the same vendor.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 CI installs Zulu 27 on Linux, macOS and Windows and its checks pass there
- [x] #2 The release workflow installs Zulu 27 wherever it installed Temurin, and Windows ARM64 keeps its verified Microsoft JDK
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
1. Replace temurin with zulu in the one CI step and the two release steps. The Java version stays 27.
2. Leave the Windows ARM64 release step on the Microsoft JDK.
3. Keep the package cache keys. They contain the version text that setup-java reports, which is 27.0.1+1.4 for Zulu and 27.0.1+100000004 for Temurin, so no package built with Temurin is reused.

No new test: the pull request checks build and run all four Java-based scanner packages with the new JDK.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Verification so far
- Both workflow files parse. Every setup-java step uses Zulu 27, and the Windows ARM64 release step still uses the verified Microsoft JDK.
- The Azul API returns a release and a SHA-256 checksum for Linux x64 and ARM64, macOS ARM64 and Windows x64, using the same query as setup-java v6.1.0.
- Repository check: lint, types and Node tests pass. One Bun test failed, "closing a wrapped watcher only stops its own processes" in test-bun/backlog-lifecycle.test.ts. Alone it fails about 1 run in 10 on a busy machine, and this change touches no code it runs.

Open: the pull request checks have to prove the first criterion.

Verification on GitHub
- Pull request checks pass on Linux, macOS and Windows, including the COBOL, Scala, Java and Kotlin package builds and the full test suite.
- Release workflow started by hand on this branch with publishing off: the scanner packages build and pass their fresh-checkout check on Linux x64 and ARM64, macOS ARM64, Windows x64 and Windows ARM64.
- In that run, validate-release failed at first because Maven Central answered 429 (too many requests) to three package downloads. That job was started again. It has no cache for these packages, unlike CI.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
CI and the release workflow install Azul Zulu 27 instead of Temurin 27, because api.adoptium.net is offline over a security incident. Windows ARM64 releases keep the verified Microsoft JDK. The next releases of the COBOL, Java, Kotlin and Scala scanner packages contain a runtime made from Zulu. setup-java verifies its checksum but supports no signature check for it.
<!-- SECTION:FINAL_SUMMARY:END -->
