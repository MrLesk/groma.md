---
id: TASK-735
title: Say actor in groma remove help, the launcher and the human guide
status: To Do
assignee: []
created_date: '2026-12-15T22:31:48Z'
labels: []
dependencies: []
type: bug
ordinal: 768000
workflow_history:
  - at: '2026-12-15T22:31:49Z'
    status: To Do
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
`groma add --help` declares "an actor" while `groma remove --help`, the launcher and the human guide's command list call the same thing "a person". TASK-253 renamed the add line and left its twin. A reader meets two words for one kind of element, and `groma add person` fails. The command argument and the agent guide say actor.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 `groma remove --help` names actors as "actor".
- [ ] #2 The launcher's add and remove texts and the human guide's command list use "actor" where they list what a command takes.
- [ ] #3 "ghost" stays where it names a drafted element.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Acceptance criteria have objective verification evidence.
- [ ] #2 Relevant checks pass and changes remain task-scoped.
- [ ] #3 Public contracts or documentation are updated when behavior changes.
- [ ] #4 Implementation Plan reflects the final approach; correction history and verification are recorded in Implementation Notes.
<!-- DOD:END -->
