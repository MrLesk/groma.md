---
id: TASK-787
title: Let Bun, npm and Git decide which certificates to trust
status: Done
assignee:
  - '@claude'
created_date: '2026-12-27T14:01:57Z'
updated_date: '2026-12-27T14:13:42Z'
field_updated_at:
  status: '2026-12-27T14:13:42.258Z'
  assignee: '2026-12-27T14:03:43.683Z'
  content: '2026-12-27T14:13:42.258Z'
labels: []
dependencies: []
references:
  - src/scanner/modules/package-manager.ts
  - src/work/backlog-cli.ts
  - plugins/scanners/jvm-package.ts
  - .github/workflows/ci.yml
  - .github/workflows/release.yml
  - .github/workflows/architecture.yml
modified_files:
  - src/scanner/modules/package-manager.ts
  - src/work/backlog-cli.ts
  - src/scanner/modules/package-trust.ts
  - src/certificate-trust.ts
  - plugins/scanners/jvm-package.ts
  - plugins/scanners/java/build.ts
  - plugins/scanners/cobol/build.ts
  - plugins/scanners/kotlin/build.ts
  - plugins/scanners/nasm/build.ts
  - plugins/scanners/scala/build.ts
  - plugins/scanners/dart/build.ts
  - scripts/prepare-bun-runtime.cjs
  - scripts/prepare-rustup.cjs
  - scripts/prepare-hosted-runner-trust.cjs
  - scripts/check-native-tls.cjs
  - .github/workflows/ci.yml
  - .github/workflows/release.yml
  - .github/workflows/architecture.yml
  - test-bun/scanner-installation.test.ts
  - test-bun/scala-scanner.test.ts
  - test-bun/jvm-trust.test.ts
  - test-bun/certificate-trust.test.ts
  - test-bun/npm-trust.test.ts
  - test-bun/certificate-bootstrap.test.ts
  - test/fixtures/certificate-trust/compromised-cas.json
  - test/fixtures/certificate-trust/incident-server-aaa.pem
  - test/fixtures/certificate-trust/incident-server-emudhra.pem
  - test/fixtures/certificate-trust/native-ed448-ca.pem
  - test/fixtures/certificate-trust/native-ed448-server.pem
  - test/fixtures/certificate-trust/other-registry-server.pem
  - test/fixtures/certificate-trust/rejected-registry-ca.pem
  - test/fixtures/certificate-trust/trusted-compromised-cas.pem
  - test/fixtures/certificate-trust/trusted-registry-ca.pem
  - test/fixtures/certificate-trust/unsupported-key-ca.pem
  - test-bun/certificate-fixtures.ts
  - test/fixtures/certificate-trust/README.md
  - docs/scanners/cobol/index.md
  - docs/scanners/dart/index.md
  - docs/scanners/setup.md
  - groma/systems/groma-md/containers/cli/components/plugin-packages.md
  - groma/groups/cli-plugins.md
  - package.json
  - CONTRIBUTING.md
type: chore
ordinal: 807000
workflow_history:
  - at: '2026-12-27T14:01:59Z'
    status: To Do
  - at: '2026-12-27T14:03:43Z'
    from: To Do
    status: In Progress
  - at: '2026-12-27T14:12:24Z'
    checked: {ac: [1, 2, 3, 4, 5], dod: [1, 2, 3, 4]}
  - at: '2026-12-27T14:13:42Z'
    from: In Progress
    status: Done
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Groma decides itself which certificate authorities a download may use. It reads certificate settings from .npmrc and bunfig.toml, passes its own list to Bun, npm and Homebrew, edits the Java runtime of scanner packages, and changes the trusted certificates of every CI and release job. Bun, npm, Homebrew, Git, Java and the operating system already make that decision and receive certificate updates from their own vendors. With a second copy of that decision, Groma has to follow each of them, and it can refuse or change settings that a person made on purpose. The maintainer decided to remove it: Groma is not responsible for updating the software of the people who use it. Checked before this task: the pinned Bun 1.5.0 and Node 26.12.1 contain none of the filtered keys in their built-in certificates.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The CLI contains no certificate filter, does not read certificate settings from .npmrc or bunfig.toml itself, and installs the Backlog.md CLI with the plain command of the installer.
- [x] #2 Scanner lookup and download work against a private registry whose certificate comes from the home .npmrc, NODE_EXTRA_CA_CERTS or the operating system, and refuse the registry when nothing trusts it.
- [x] #3 Scanner builds still reject a download with an unexpected checksum.
- [x] #4 The CI, release and architecture workflows contain no certificate steps, and no build script demands a minimum Node version. Pinned versions and checksums stay.
- [x] #5 The documentation says who decides about certificates.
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
Final system: Groma starts Bun, npm, Homebrew, Git and Java with the settings of the person who runs them, and each tool decides which certificates to trust. Groma adds one default for its own package manager calls: NODE_USE_SYSTEM_CA=1, because Bun otherwise ignores certificates that are installed only in the operating system. A value set by the user wins.

1. Shipped code: delete src/certificate-trust.ts and src/scanner/modules/package-trust.ts. runPackageManager starts Bun directly. installBacklogCli runs the plain command of the installer.
2. Scanner builds: use plain fetch and the build JDK's own certificates, and run dart pub get through its launcher. Keep every pinned version and SHA-256 check.
3. Build scripts and workflows: delete the two certificate scripts, their steps and the workflow settings that fed them. Keep the pinned Bun, Rustup and JDK downloads with their digests, and drop their Node version checks.
4. Tests: delete the filter tests and the fixtures only they used. Move the two checks below to the files that own the behaviour.
5. Docs and map: say who decides about certificates.

Tests kept, not added:
- Rule: scanner packages come from the registry of the user's .npmrc, with the certificate that file names (docs/scanners/setup.md). Wrong result: groma plugin add accepts an unknown certificate, or refuses the registry although cafile names its certificate authority. Gap: test-bun/scanner-installation.test.ts covers the registry and token only over HTTP. It gets the HTTPS case and reuses its registry fixture.
- Rule: scanner builds reject a download with an unexpected checksum. The existing Scala launcher test moves to test-bun/scala-scanner.test.ts.
- test-bun/git-proxy-trust.test.ts stays: Git sources use the user's own Git settings (docs/scanners/setup.md).

C4 and OKF: no element or relationship changes. The Plugin packages component loses two code files and one sentence of its description.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Verification on 2026-12-27 (macOS arm64, Bun 1.5.0, Node 26.15.1, NODE_USE_SYSTEM_CA removed from the shell):
- bun run check, each part run on its own: lint, types, 26 Node tests and 1091 Bun tests pass, 0 fail, 69 skip. A clean a556f5a3 gives 1103 pass, 0 fail, 69 skip. The difference is the 14 deleted or moved tests and the 2 tests that kept their behaviour.
- AC1: the source contains no certificate code. test-bun/backlog-cli.test.ts covers the installer commands.
- AC2, home .npmrc: the new HTTPS test in test-bun/scanner-installation.test.ts. It fails when the package manager gets another home directory, when cafile is taken out of the .npmrc, and when certificate checks are switched off. The same test passes with the standalone executable.
- AC2, operating system: readPublishedRelease and installDependencies ran in an offline Linux container. Without the certificate both refuse the registry. With it in /etc/ssl/certs/ca-certificates.crt both work. With NODE_USE_SYSTEM_CA=0 set by the user both refuse again. Bun 1.4.3 and 1.5.0 give the same results. The automated tests cannot cover this case, because they would have to change the certificates of the computer.
- AC2, NODE_EXTRA_CA_CERTS: both functions work with it on macOS and Linux, and refuse the registry without it.
- AC3: the nasm, cobol, kotlin and scala builds refused changed content for their first download. The java build downloads nothing.
- Scanner builds with JDK 25: nasm, java, kotlin, cobol and scala build, and their 19 package tests pass. The dart build did not run because the Dart SDK is not installed.
- AC4: the three workflows parse, every alias resolves, and only the certificate steps and one .NET setup are gone. All 64 shell blocks pass bash -n. The workflows did not run on GitHub.
- groma scan leaves only the two recorded map files changed.

The validate job of release.yml no longer installs .NET: only the deleted certificate check used it there. The C# tests run in ci.yml, and the build-scanners job sets up .NET itself to build the C# worker.

The checkout asked for Node 26.12.1 since the October change. It now asks for Node 24: the 26 Node tests pass on Node 24.13.0 and 26.15.1. They fail on Node 20.19.6, because src/drafts/write-page.ts uses Map.groupBy. The published npm package keeps its own minimum in scripts/package-cli.ts.

Visible change for the Backlog.md installation: Groma 1.0.0 passed the certificates of the operating system to npm and Bun when it installed the Backlog.md CLI. Now the person's own npm, Bun or Homebrew runs with its own settings.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Groma no longer decides which certificates are trusted. Its own copy of the certificate filter is gone from the CLI, the scanner builds, CI and the release. Scanner downloads run Bun with the settings of the user, and also accept certificates that are installed in the operating system. The Backlog.md CLI installs with the plain command of npm, Bun or Homebrew. Pinned versions and checksums stay.

All local checks pass. The Dart scanner build and the changed workflows run for the first time in CI.
<!-- SECTION:FINAL_SUMMARY:END -->
