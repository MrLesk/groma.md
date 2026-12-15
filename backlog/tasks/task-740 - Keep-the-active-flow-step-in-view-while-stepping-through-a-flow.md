---
id: TASK-740
title: Keep the active flow step in view while stepping through a flow
status: To Do
assignee: []
created_date: '2026-12-15T22:31:53Z'
labels: []
dependencies: []
type: bug
ordinal: 773000
workflow_history:
  - at: '2026-12-15T22:31:53Z'
    status: To Do
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
On a short window, a person walking a flow with Next sees the map frame each step. Meanwhile the highlighted step slides below the bottom of the details pane, and they must scroll by hand to read it. Other lists on the map already follow their selection. This happens on the standalone map and inside Backlog's architecture page.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Stepping with Next, Previous or a step's own button keeps the active step visible in the step list at 1024 by 768.
- [ ] #2 A step that is already visible does not move the list.
- [ ] #3 A repaint that does not change the step leaves the pane where the person scrolled it.
- [ ] #4 Inside Backlog's architecture page the step list follows the same way, and Backlog's page does not move.
- [ ] #5 Each step's camera framing and the place of flows in the hierarchy are unchanged.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Acceptance criteria have objective verification evidence.
- [ ] #2 Relevant checks pass and changes remain task-scoped.
- [ ] #3 Public contracts or documentation are updated when behavior changes.
- [ ] #4 Implementation Plan reflects the final approach; correction history and verification are recorded in Implementation Notes.
<!-- DOD:END -->
