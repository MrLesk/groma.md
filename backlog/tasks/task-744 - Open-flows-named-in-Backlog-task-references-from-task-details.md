---
id: TASK-744
title: Open flows named in Backlog task references from task details
status: Done
assignee:
  - '@codex'
created_date: '2026-12-15T22:31:58Z'
updated_date: '2026-12-16T07:33:53Z'
field_updated_at:
  status: '2026-12-16T07:33:53.252Z'
  assignee: '2026-12-16T07:21:40.331Z'
  content: '2026-12-16T07:33:53.252Z'
labels: []
dependencies: []
modified_files:
  - src/work/pins.ts
  - src/viewers/tui/flow-navigation.ts
  - src/viewers/tui/navigation-details.ts
  - src/viewers/web/task-diff/view.ts
  - src/viewers/web/task-diff/control.ts
  - src/viewers/web/render.ts
  - docs/agent-instructions/backlog.md
  - docs/viewers/web/index.md
  - docs/viewers/tui/index.md
  - test-bun/flow-navigation.test.ts
type: feature
ordinal: 777000
workflow_history:
  - at: '2026-12-15T22:31:58Z'
    status: To Do
  - at: '2026-12-16T07:33:53Z'
    from: In Progress
    status: Done
    checked: {ac: [1, 2, 3, 4, 5], dod: [1, 2, 3, 4]}
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Backlog task references can now name a Groma flow. Groma's own task details still treat a flow ID as plain context, in the web panel and the terminal, so a reader of the same task gets a link in Backlog and plain text in Groma. Groma's Backlog guide also tells agents that only element IDs and source files link. A flow has no single place on the map, so it gets no pin.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 In groma web, a task reference naming a flow opens that flow's walkthrough from the task details.
- [x] #2 In the terminal viewer, opening a flow reference in a task record lights that flow and opens its reader.
- [x] #3 Flow references follow the same project scoping as element references in a combined map.
- [x] #4 A task that references only a flow gets no pin, and element pins are unchanged.
- [x] #5 The Backlog guide says a task reference can be a flow ID and that it opens the walkthrough.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 Acceptance criteria have objective verification evidence.
- [x] #2 Relevant checks pass and changes remain task-scoped.
- [x] #3 Public contracts or documentation are updated when behavior changes.
- [x] #4 Implementation Plan reflects the final approach; correction history and verification are recorded in Implementation Notes.
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Scoping rule (src/work/pins.ts): a task stores IDs local to its own project, and the combined map qualifies a mounted project's IDs as <key>::<id>. One helper, mapId, applies that rule for resolveTaskReference (elements, unchanged behaviour) and a new resolveTaskFlow, which finds the flow in world.flows. Groma's flow ID is its groma.id, stored at flows/<id>.md with type Groma Flow, the same value Backlog BACK-1049 recognises. An element match wins, as in Backlog. touchedElements and pinsOf stay element-only, so a flow-only task gets no pin.
2. Web (src/viewers/web/task-diff/view.ts, control.ts, render.ts): a References row that names a flow becomes a link with the flow's title and its ID on hover; clicking it opens that flow alone as the walkthrough, clearing active tasks and the Markdown history like an element reference does. render.ts stays at 500 lines.
3. Terminal (src/viewers/tui/flow-navigation.ts, navigation-details.ts): split toggleFlow into openFlow (lights the flow and opens its reader, closing Work) and toggleFlow (a second press clears it). Enter on a flow reference row calls openFlow, so a flow that was already lit stays open.
4. Docs: the Backlog agent guide (docs/agent-instructions/backlog.md) says a reference can be a flow ID and that it opens the walkthrough without a pin; the web and terminal viewer docs say what a flow reference opens.
5. Test (test-bun/flow-navigation.test.ts), one supported-flow test: from a Work record, Enter on a flow reference lights that flow and opens its reader for a root task, opens <key>::<id> for a mounted project's task, keeps the flow open when it was already lit, and the reference touches no element (no pin). Wrong results it catches: Enter on a flow reference doing nothing (current main), opening the root's flow for a child task, toggling an already-lit flow off, a flow reference placing a pin. No existing test has a task referencing a flow. The web link has no DOM test harness; it is checked live on a scratch copy.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Task references open the matching project flow without placing an element pin. Verified the root, mounted and already open cases in the navigation tests. In a copy of Orbit Cloud, ORB-1 opened the purchase walkthrough through the web detail link and the terminal reader. The full check passed (1,026 tests, 67 skipped), as did code hygiene.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Task references open the matching project flow without placing an element pin. Verified the root, mounted and already open cases in the navigation tests. In a copy of Orbit Cloud, ORB-1 opened the purchase walkthrough through the web detail link and the terminal reader. The full check passed (1,026 tests, 67 skipped), as did code hygiene.
<!-- SECTION:FINAL_SUMMARY:END -->
