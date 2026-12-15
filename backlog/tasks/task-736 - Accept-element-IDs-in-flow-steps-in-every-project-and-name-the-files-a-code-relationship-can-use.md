---
id: TASK-736
title: >-
  Accept element IDs in flow steps in every project and name the files a code
  relationship can use
status: To Do
assignee: []
created_date: '2026-12-15T22:31:49Z'
labels: []
dependencies: []
type: bug
ordinal: 769000
workflow_history:
  - at: '2026-12-15T22:31:50Z'
    status: To Do
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
At a superproject root, `groma add flow --steps` accepts element IDs as link targets. In a single project the same input fails with "step endpoint does not resolve to an element", and no help or guide mentions IDs, so agents hand-build paths relative to the flow file. `groma add relation` between two components that own code fails with "code relationships require source-file endpoints" without naming a file to use.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 In a single project, `groma add flow` and `groma edit <flow> --steps` accept an element ID as a step endpoint link target and store the same relative link a path gives.
- [ ] #2 A superproject root keeps accepting qualified IDs and paths as today.
- [ ] #3 `--steps` help and the agent relationships guide show the ID form next to the path form.
- [ ] #4 The code-relationship error from add, edit and accept, in one project and at a superproject root, lists the files of the component named by ID, in the form the command accepts there.
- [ ] #5 Path input and stored flow files are unchanged.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Acceptance criteria have objective verification evidence.
- [ ] #2 Relevant checks pass and changes remain task-scoped.
- [ ] #3 Public contracts or documentation are updated when behavior changes.
- [ ] #4 Implementation Plan reflects the final approach; correction history and verification are recorded in Implementation Notes.
<!-- DOD:END -->
