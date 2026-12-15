---
id: TASK-744
title: Open flows named in Backlog task references from task details
status: To Do
assignee: []
created_date: '2026-12-15T22:31:58Z'
labels: []
dependencies: []
type: feature
ordinal: 777000
workflow_history:
  - at: '2026-12-15T22:31:58Z'
    status: To Do
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Backlog task references can now name a Groma flow. Groma's own task details still treat a flow ID as plain context, in the web panel and the terminal, so a reader of the same task gets a link in Backlog and plain text in Groma. Groma's Backlog guide also tells agents that only element IDs and source files link. A flow has no single place on the map, so it gets no pin.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 In groma web, a task reference naming a flow opens that flow's walkthrough from the task details.
- [ ] #2 In the terminal viewer, opening a flow reference in a task record lights that flow and opens its reader.
- [ ] #3 Flow references follow the same project scoping as element references in a combined map.
- [ ] #4 A task that references only a flow gets no pin, and element pins are unchanged.
- [ ] #5 The Backlog guide says a task reference can be a flow ID and that it opens the walkthrough.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Acceptance criteria have objective verification evidence.
- [ ] #2 Relevant checks pass and changes remain task-scoped.
- [ ] #3 Public contracts or documentation are updated when behavior changes.
- [ ] #4 Implementation Plan reflects the final approach; correction history and verification are recorded in Implementation Notes.
<!-- DOD:END -->
