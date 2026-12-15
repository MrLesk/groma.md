---
id: TASK-741
title: Open maps with several systems with nothing selected
status: To Do
assignee: []
created_date: '2026-12-15T22:31:54Z'
labels: []
dependencies: []
type: bug
ordinal: 774000
workflow_history:
  - at: '2026-12-15T22:31:55Z'
    status: To Do
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
A combined workspace map opens with the alphabetically first project's system selected and its details open. On the Orbit root that is Analytics Pipeline, also inside Backlog's architecture page. Nothing makes that system the right place to start, and the address gains a ?system= the person never chose. A single repository with several systems has the same arbitrary start. A repository with one system still opens on it.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 A desktop map with more than one internal system opens on the whole map, with nothing selected and no details panel, when its address names no selection.
- [ ] #2 A desktop map with exactly one internal system still opens with that system selected.
- [ ] #3 An address that names a selection, a revision view, and widths under 900 px behave as before.
- [ ] #4 The same holds for the map inside Backlog's architecture page.
- [ ] #5 The web viewer documentation says what a desktop map opens on.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Acceptance criteria have objective verification evidence.
- [ ] #2 Relevant checks pass and changes remain task-scoped.
- [ ] #3 Public contracts or documentation are updated when behavior changes.
- [ ] #4 Implementation Plan reflects the final approach; correction history and verification are recorded in Implementation Notes.
<!-- DOD:END -->
