---
id: TASK-733
title: Suggest the closest command when a top-level command is mistyped
status: To Do
assignee: []
created_date: '2026-12-15T22:31:46Z'
labels: []
dependencies: []
type: bug
ordinal: 766000
workflow_history:
  - at: '2026-12-15T22:31:46Z'
    status: To Do
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
A person or agent who mistypes a top-level command, such as `groma veiw`, gets "too many arguments. Expected 0 arguments but got 1". One level down, `groma project lst` names the unknown command and suggests `list`. The root differs because bare `groma` opens the launcher, so the typo is read as an argument. The message hides that the word was meant as a command and offers no way forward.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 A mistyped top-level command exits with an error that names the unknown command and suggests the closest one.
- [ ] #2 Bare `groma`, `groma --plain` and every existing command and option behave as before.
- [ ] #3 A mistyped command does nothing else before it fails.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Acceptance criteria have objective verification evidence.
- [ ] #2 Relevant checks pass and changes remain task-scoped.
- [ ] #3 Public contracts or documentation are updated when behavior changes.
- [ ] #4 Implementation Plan reflects the final approach; correction history and verification are recorded in Implementation Notes.
<!-- DOD:END -->
