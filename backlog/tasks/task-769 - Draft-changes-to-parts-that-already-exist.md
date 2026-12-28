---
id: TASK-769
title: Draft changes to parts that already exist
status: To Do
assignee: []
created_date: '2026-12-24T22:49:11Z'
updated_date: '2026-12-24T22:49:26Z'
field_updated_at:
  content: '2026-12-24T22:49:26.563Z'
labels: []
milestone: m-7
dependencies:
  - TASK-766
  - TASK-768
references:
  - browser-map
  - architecture-authoring
priority: medium
type: feature
ordinal: 799000
workflow_history:
  - at: '2026-12-24T22:49:12Z'
    status: To Do
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Most plans change something that is already there: a component gets a new job, moves to another container or goes away. A page can already say what changes and what goes away. This step lets people draw it and follows it until it is built.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 While drawing, a person can choose a real part and say what changes about it, move it to another surface or mark it as going away.
- [ ] #2 The map shows a moved part at both places, the full one where it stands today and the dashed one where it will stand.
- [ ] #3 A change, a move and a removal each count as built once a scan or a person confirms it, and the page keeps the line as built.
- [ ] #4 Until then no file of the real part changes.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Acceptance criteria have objective verification evidence.
- [ ] #2 Relevant checks pass and changes remain task-scoped.
- [ ] #3 Public contracts or documentation are updated when behavior changes.
- [ ] #4 Implementation Plan reflects the final approach; correction history and verification are recorded in Implementation Notes.
<!-- DOD:END -->
