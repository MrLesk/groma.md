---
id: TASK-734
title: Open the browser map when groma web starts in a terminal
status: To Do
assignee: []
created_date: '2026-12-15T22:31:47Z'
labels: []
dependencies: []
type: enhancement
ordinal: 767000
workflow_history:
  - at: '2026-12-15T22:31:48Z'
    status: To Do
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
`groma web`, the launcher row and the `groma init` prompt "Open the browser map now?" all say they open the browser map, but Groma only starts the server and prints its address. A person then has to copy the URL. The map should open when a person starts it in a terminal and stay closed for agents, scripts and Backlog.md, which start Groma without a terminal. `--no-open` keeps it closed on request.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 `groma web` in an interactive terminal opens the printed URL in the default browser on macOS, Linux and Windows.
- [ ] #2 `groma web --no-open`, and any start without an interactive terminal, including the one Backlog.md makes, opens no browser.
- [ ] #3 When the browser cannot be opened, the command keeps running and the URL is still printed.
- [ ] #4 Yes to "Open the browser map now?" in `groma init` and the launcher's `groma web` row open the map.
- [ ] #5 Help, README and product docs describe when the map opens and the `--no-open` flag.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Acceptance criteria have objective verification evidence.
- [ ] #2 Relevant checks pass and changes remain task-scoped.
- [ ] #3 Public contracts or documentation are updated when behavior changes.
- [ ] #4 Implementation Plan reflects the final approach; correction history and verification are recorded in Implementation Notes.
<!-- DOD:END -->
