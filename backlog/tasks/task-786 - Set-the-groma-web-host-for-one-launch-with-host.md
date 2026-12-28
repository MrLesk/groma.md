---
id: TASK-786
title: Set the groma web host for one launch with --host
status: Done
assignee:
  - '@claude'
created_date: '2026-12-27T12:54:34Z'
updated_date: '2026-12-27T12:57:44Z'
field_updated_at:
  content: '2026-12-27T12:57:44.789Z'
  status: '2026-12-27T12:57:44.789Z'
labels: []
dependencies: []
references:
  - https://github.com/MrLesk/groma.md/issues/274
  - https://github.com/MrLesk/groma.md/pull/275
  - src/cli.ts
  - src/viewers/web/server.ts
modified_files:
  - src/viewers/web/server.ts
  - src/cli.ts
  - test-bun/web-startup.test.ts
  - test-bun/web-browser-open.test.ts
  - docs/config.md
  - docs/viewers/web/index.md
type: feature
ordinal: 807000
workflow_history:
  - at: '2026-12-27T12:54:35Z'
    status: In Progress
  - at: '2026-12-27T12:56:52Z'
    checked: {ac: [1, 2, 3, 4]}
  - at: '2026-12-27T12:57:44Z'
    from: In Progress
    status: Done
    checked: {dod: [1, 2, 3, 4]}
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Issue 274: a desktop app embeds the live map and must stay on this computer, while the shared config.json may set webHost to 0.0.0.0 for the team. Editing the file, or checking it before the launch, does not work: the file is shared and can change in between. backlog browser already has --host for one run, so groma web uses the same option name and meaning (decided by Alex on 2026-12-27, instead of the --loopback-only flag proposed in pull request 275).
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 groma web --host 127.0.0.1 listens on 127.0.0.1 only while config.json sets webHost to 0.0.0.0, and config.json stays unchanged
- [x] #2 groma web --host with a network address starts with the network warning, and the warning names --host as the cause
- [x] #3 An empty --host is refused, and a host this computer cannot listen on is an error that names --host
- [x] #4 Without --host, webHost and the default host work as before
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
startWebViewer takes the host option and listeningHost picks it before webHost, so the listener, the availability probe and the next-port retry all use one value. The error and the warning name the setting that chose the host. Tests: (1) authority issue 274; wrong result: the override is ignored and the map stays on the network, or a network --host starts without a warning; no test sets a host outside config.json; one listener test. (2) authority: config.json already refuses an empty webHost because it listens on every address; wrong result: --host "" opens the map to the network; one test. (3) wrong result: the CLI drops the option; one CLI start with --host localhost, whose printed address differs from the default.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Real starts of the command, with the listening address read from lsof: webHost 0.0.0.0 alone listens on every interface; with --host 127.0.0.1 it listens on 127.0.0.1 only and config.json keeps its checksum; --host 0.0.0.0 warns and names --host; --host "" and --host 203.0.113.7 stop with an error that names --host; an occupied port on 127.0.0.1 stops as before. The three new tests fail when the server ignores the option or the command drops it.

docs/config.md said that a server for several projects always listens on this computer only. That stopped being true with TASK-691: the server uses the webHost of the project that lists the others (measured with 0.0.0.0). The text now says so; the behavior is unchanged.

Lint, the scrollbar check, types, 26 Node tests and 1106 viewer tests pass; 69 viewer tests are skipped on this computer because their scanner packages are not built here.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
groma web --host <address> sets the host for one launch and leaves config.json unchanged. It decides over webHost, an empty value is refused, and the error and the network warning name the setting that chose the host.
<!-- SECTION:FINAL_SUMMARY:END -->
