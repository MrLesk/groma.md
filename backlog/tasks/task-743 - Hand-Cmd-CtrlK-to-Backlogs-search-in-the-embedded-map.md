---
id: TASK-743
title: Hand Cmd/Ctrl+K to Backlog's search in the embedded map
status: To Do
assignee: []
created_date: '2026-12-15T22:31:56Z'
labels: []
dependencies:
  - TASK-742
type: enhancement
ordinal: 776000
workflow_history:
  - at: '2026-12-15T22:31:57Z'
    status: To Do
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Inside Backlog's architecture page, Backlog's search and the map's search show the same Cmd/Ctrl+K hint. Which one opens depends on where focus last was, so after a click on the map the key opens the map's search. Backlog's search owns that key on every other Backlog page. The map's own search stays available through its field and /.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 In a map embedded in Backlog, the map's search field shows no Cmd/Ctrl+K hint, and Help lists / to open it.
- [ ] #2 Pressing Cmd/Ctrl+K while the embedded map has focus opens Backlog's search, not the map's.
- [ ] #3 / and a click on the field still open the map's search in the embed.
- [ ] #4 The standalone map keeps Cmd/Ctrl+K, its hint and its Help text.
- [ ] #5 The web viewer documentation states the embed's search keys and the message it sends to Backlog.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Acceptance criteria have objective verification evidence.
- [ ] #2 Relevant checks pass and changes remain task-scoped.
- [ ] #3 Public contracts or documentation are updated when behavior changes.
- [ ] #4 Implementation Plan reflects the final approach; correction history and verification are recorded in Implementation Notes.
<!-- DOD:END -->
