---
id: TASK-768
title: Build drafts through Backlog tasks
status: To Do
assignee: []
created_date: '2026-12-24T22:49:10Z'
updated_date: '2026-12-24T22:49:25Z'
field_updated_at:
  content: '2026-12-24T22:49:25.611Z'
labels: []
milestone: m-7
dependencies:
  - TASK-765
references:
  - work-pins
  - web-details
  - scan-reconciliation
priority: medium
type: feature
ordinal: 798000
workflow_history:
  - at: '2026-12-24T22:49:11Z'
    status: To Do
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
After the approval, agents build for days or weeks. The person who approved wants to see on the map what is done, what is being built and by whom, and to notice when the result is not what the plan asked for. Backlog.md owns milestones and tasks, and a task already references a drafted part by its id. Groma only has to show it.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 The draft shows its tasks by milestone with status and assignee, read from Backlog.md, and which parts no task names yet.
- [ ] #2 The walls of an approved part rise with the ticked acceptance criteria of the tasks that name it. They never reach the roof before the part is discovered, even when the task is Done.
- [ ] #3 A part without a task stays on its foundation. Without Backlog.md the map shows the draft as before.
- [ ] #4 The details of a drafted part name what the last scan found that may be this part, and a person can accept it there.
- [ ] #5 An approved draft offers a prompt to copy for the agent: create the milestones and tasks, build in order, run groma accept for each part.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Acceptance criteria have objective verification evidence.
- [ ] #2 Relevant checks pass and changes remain task-scoped.
- [ ] #3 Public contracts or documentation are updated when behavior changes.
- [ ] #4 Implementation Plan reflects the final approach; correction history and verification are recorded in Implementation Notes.
<!-- DOD:END -->
