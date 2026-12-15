---
id: TASK-742
title: Leave project switching to Backlog in the embedded map
status: To Do
assignee: []
created_date: '2026-12-15T22:31:55Z'
labels: []
dependencies: []
type: enhancement
ordinal: 775000
workflow_history:
  - at: '2026-12-15T22:31:56Z'
    status: To Do
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Inside Backlog's architecture page, the map shows its own project switcher beside Backlog's project sidebar. Choosing a project there moves only the map. Backlog's address, sidebar and task links stay on the old project. Backlog's sidebar already chooses which project the map shows, and two switchers that disagree make task ownership unclear.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 A map embedded in Backlog shows no project switcher, at a workspace root and in a mounted project.
- [ ] #2 No other project link takes its place in the embedded header.
- [ ] #3 The standalone map keeps its project switcher and its behaviour.
- [ ] #4 The embedded header keeps its search, revision and map controls usable at 900 px and wider.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Acceptance criteria have objective verification evidence.
- [ ] #2 Relevant checks pass and changes remain task-scoped.
- [ ] #3 Public contracts or documentation are updated when behavior changes.
- [ ] #4 Implementation Plan reflects the final approach; correction history and verification are recorded in Implementation Notes.
<!-- DOD:END -->
