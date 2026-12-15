---
id: TASK-738
title: Show the project title and a true scanner line in the Groma launcher
status: To Do
assignee: []
created_date: '2026-12-15T22:31:51Z'
labels: []
dependencies: []
type: bug
ordinal: 771000
workflow_history:
  - at: '2026-12-15T22:31:51Z'
    status: To Do
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The launcher heads every project with its folder name, such as "playground", while the maps show the title from project.md, "Orbit Cloud". At a superproject root without scanners of its own it also says "No source project detected", although `groma scan` there scans every mounted project. The launcher is the first screen a person sees, and both lines misdescribe the project.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 The launcher shows the project's title, or the folder name when the project has none.
- [ ] #2 In a folder that mounts projects and has no matching scanner of its own, the launcher and its Plugins page say that the mounted projects scan on their own, not that no source project exists.
- [ ] #3 A single project and a root with its own matching scanners keep their current scanner line.
- [ ] #4 The launcher still offers no `groma view` row, and its keys are unchanged.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Acceptance criteria have objective verification evidence.
- [ ] #2 Relevant checks pass and changes remain task-scoped.
- [ ] #3 Public contracts or documentation are updated when behavior changes.
- [ ] #4 Implementation Plan reflects the final approach; correction history and verification are recorded in Implementation Notes.
<!-- DOD:END -->
