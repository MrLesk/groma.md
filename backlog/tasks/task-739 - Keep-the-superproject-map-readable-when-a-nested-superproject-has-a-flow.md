---
id: TASK-739
title: Keep the superproject map readable when a nested superproject has a flow
status: To Do
assignee: []
created_date: '2026-12-15T22:31:52Z'
labels: []
dependencies: []
type: bug
ordinal: 772000
workflow_history:
  - at: '2026-12-15T22:31:52Z'
    status: To Do
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
A flow saved in a mid-level superproject, such as commerce mounting storefront-web and checkout-api, works inside that project but breaks its parent. `groma view --plain`, `groma view <id> --plain` and `groma export` at the root fail with "step endpoint does not resolve to an element". The parent resolves the nested project's flow against that project's own elements only. Nested superprojects and their multi-repository flows are documented as supported.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 With a flow saved in a nested superproject, `groma view --plain`, element and flow views and `groma export` at the root succeed.
- [ ] #2 The root map lists that flow, qualified by the nested project's key, with its steps.
- [ ] #3 The nested superproject's own map shows the flow as before.
- [ ] #4 A flow whose step truly does not resolve still fails as today.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Acceptance criteria have objective verification evidence.
- [ ] #2 Relevant checks pass and changes remain task-scoped.
- [ ] #3 Public contracts or documentation are updated when behavior changes.
- [ ] #4 Implementation Plan reflects the final approach; correction history and verification are recorded in Implementation Notes.
<!-- DOD:END -->
