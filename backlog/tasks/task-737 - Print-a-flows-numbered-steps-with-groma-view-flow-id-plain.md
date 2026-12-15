---
id: TASK-737
title: Print a flow's numbered steps with groma view <flow-id> --plain
status: To Do
assignee: []
created_date: '2026-12-15T22:31:50Z'
labels: []
dependencies: []
type: bug
ordinal: 770000
workflow_history:
  - at: '2026-12-15T22:31:51Z'
    status: To Do
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
`groma view <flow-id> --plain` prints the flow's raw Markdown: frontmatter and a table of relative `../../` links. `--plain` is ignored for flows, although it gives a readable answer for elements. Backlog.md's shipped guide sends agents to `groma view <id> --plain`, and tasks reference flow IDs. An agent then reads paths instead of the step sequence the map shows.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 `groma view <flow-id> --plain` prints the flow's title, overview and its steps numbered in order, each as source and target element IDs with the action, without frontmatter or link paths.
- [ ] #2 This works for a single-project flow, a superproject root flow and a mounted project's flow addressed by qualified ID.
- [ ] #3 The step list follows the existing `--max-count`, `--skip` and `--count` window.
- [ ] #4 Without `--plain` the command still prints the complete Markdown record.
- [ ] #5 `groma view --help` and the inspect guide describe the flow output.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Acceptance criteria have objective verification evidence.
- [ ] #2 Relevant checks pass and changes remain task-scoped.
- [ ] #3 Public contracts or documentation are updated when behavior changes.
- [ ] #4 Implementation Plan reflects the final approach; correction history and verification are recorded in Implementation Notes.
<!-- DOD:END -->
