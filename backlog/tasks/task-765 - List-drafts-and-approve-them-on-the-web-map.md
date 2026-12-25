---
id: TASK-765
title: List drafts and approve them on the web map
status: Done
assignee:
  - '@claude'
created_date: '2026-12-24T22:49:06Z'
updated_date: '2026-12-25T18:33:59Z'
field_updated_at:
  status: '2026-12-25T10:22:14.914Z'
  assignee: '2026-12-25T08:07:20.253Z'
  content: '2026-12-25T18:33:59.360Z'
labels: []
milestone: m-7
dependencies:
  - TASK-764
references:
  - web-details
  - web-hierarchy
  - browser-session
  - web-server
priority: high
type: feature
ordinal: 795000
workflow_history:
  - at: '2026-12-24T22:49:07Z'
    status: To Do
  - at: '2026-12-25T08:07:20Z'
    from: To Do
    status: In Progress
  - at: '2026-12-25T10:22:03Z'
    checked: {ac: [1, 2, 3, 4, 5, 6], dod: [1, 2, 3, 4]}
  - at: '2026-12-25T10:22:14Z'
    from: In Progress
    status: Done
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
A plan of forty parts cannot be judged part by part on the map. The person who approves it needs to find the draft, read its outcome, see everything it asks for in one place and say yes to exactly that. The web map has no list of drafts and shows a drafted part only by itself.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 A Drafts list on the map names every draft with its state: waiting for approval, approved, or how many of its parts are discovered.
- [x] #2 An open draft shows its outcome and one tree of its parts by place. In a big draft the containers start closed and show how many parts they hold. Selecting a row selects the part on the map.
- [x] #3 While a draft is open it stays clear and today's parts and other drafts step back. The parts it connects to stay readable.
- [x] #4 The details of a drafted part lead back to its draft.
- [x] #5 Approve opens a write view that says what gets built and approves exactly the page on screen. If the page changed meanwhile, nothing is approved and the person is told.
- [x] #6 The list, the tree and the details mark drafted, approved and discovered parts the way the map does.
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
1. Core: a loaded draft carries the text of its plan, which is its page without the status and the places. Approving takes the draft's id and, from the map, the plan the person read. A different stored plan refuses the approval and stores nothing. The map's server gets the matching write route, also for a draft of a superproject that has no architecture of its own.
2. Selection: an open draft is one more kind of selection, next to architecture, a task and a flow. It is kept while the project has the draft and shared as draft=<id> in the address.
3. src/viewers/web/draft/ owns what the page shows of drafts: list.ts the Drafts list beside Tags, pane.ts the draft's pane with its outcome, its state, its parts, connections and flows, parts-tree.ts the parts by place, tree.ts their rows, miniature.ts the small picture of a part in lists and panes, focus.ts what stays clear while a draft is open. Approve is described as data in organisms/commands.ts like every pane write.
4. The pane lists everything the page plans, also what the map cannot draw: a flow over a connection that went away names that connection and cannot be lit, and a connection without a line on the map cannot be selected. A flow that is stored by now stays in the list.
5. Map: an open draft dims everything else with the same look as a tag focus. A tag focus that a person sets wins. The names of that look in the map painter become neutral (focusOn, in-focus), because it no longer belongs to tags alone.
6. organisms/record-panes.ts picks the pane of a selected draft, flow, group, relationship or set of elements, so render.ts keeps the page together and no longer knows each pane. organisms/record-rows.ts has the titled rows of a pane that lead to another record. One of them leads from a part, connection or flow back to its draft, with what the draft changes about a part that exists.
7. Docs: docs/viewers/web/index.md describes the list, the pane, the address and the write.

Tests (rule, wrong result, gap):
- Approve approves exactly the page on screen (criterion 5). Wrong: a plan that changed after the person opened it is approved. draft-pages.test.ts only approved the stored page. Its approval test now sends the plan text.
- A draft of a superproject can be approved on the combined map (criterion 5). Wrong: the write is refused because no project is found for the id. No test sent a draft id through the combined map's write target. One case next to the other draft pages.
- The tree shows every part of a draft once, under the surface it stands on, with the count of a closed container (criterion 2). Wrong: a part is missing, stands under the wrong surface or is counted twice. Nothing covered it. test-bun/draft-tree.test.ts reads the tree of one draft before and after its approval.
- A shared address opens the draft it names, and a draft that is gone is closed (criteria 2 and 4). Wrong: the link opens nothing or the pane keeps a removed draft. web-selection.test.ts covered tasks and flows only. Extended.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Evidence for the criteria, on the live map in Chrome at 1400 by 900 unless said otherwise. The sample projects are a shop with one drafted feature and a product planned from nothing with 44 components, 3 of them built.
- 1: the list names each draft with its state: "waiting for approval", "approved, 3 of 44 discovered", and a page that does not fit says so.
- 2: draft-tree test for the tree and its counts. Live: the outcome, the state and the tree; with 61 parts the containers start closed and count. A click on a row selects the part on the map.
- 3: today's parts and other drafts step back, the parts it connects to stay clear, in Iso, 2D and Layers. A tag focus wins over the open draft.
- 4: the pane of a planned part, connection and flow, and of a part that a draft changes, has a Draft row that opens the draft.
- 5: draft-pages tests: an approval with an older plan is refused, and a combined map approves its own draft and one of a mounted project. Live: Approve asks with the number of parts, Cancel stores nothing, and a page that changed on disk while the view was open is refused with a sentence in the bar.
- 6: list, tree and part pane draw a part with the lines of the map: dashed, on a foundation, full. Compared side by side in dark and light.
Also looked at: a window of 1000 pixels, phone width, an exported static page (no Approve there), Escape, and a shared address with draft=<id>.

Correction history
- The pane of a draft left out a flow over a connection that went away since, and a flow that was stored since. It now lists both, the first with the connection that is missing.
- draftPlaces was a name for a tree of parts and collided with the stored places of a page. It is draftTree in parts-tree.ts.

Limits
- Not looked at in Firefox or on a real phone.
- An approval can only be given on a live map or with groma draft --approve, as every write.

Reviews: the cold simplicity review and the full-context review covered this task together with TASK-763 and TASK-764. Their findings are applied.

Checks: typecheck, lint and the complete fast, Node, compiler and packaging suites at this commit. All tests of drafts pass. TASK-763 names the tests that ran into a time limit.

- Correction after the reviews: the panes and the hierarchy listed a connection, a flow or a child that only a draft has like one that exists. The arrow and the checkbox are now dashed, as on the map, and the child is dimmed, as in the hierarchy. Looked at in the pane of a system, a container and a connection, in dark and light.

Found while preparing the review, after Done
- A new part had only its name in the draft's pane, so a person approved it without reading what it does. Every row of the tree now has the text of the page below the name: what a new part does, what changes, or why a part goes away. The Draft row of a part that goes away has the reason too.
- An approved draft with nothing built yet only said "approved" while its tree counted "0 of 7". It now says "approved, 0 of 7 discovered".
- The hierarchy showed a planned person like one that exists. It is dimmed now, like every planned element there.
- The counts in the header included planned parts. They now count what exists.
Looked at in Iso, 2D and Layers, dark and light, and at phone width, with a small and a large draft.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
The web map has a Drafts list beside the view switch. An open draft shows its outcome, its state and its parts as one tree by place, while everything else on the map steps back. Approve asks once and stores exactly the plan on screen. If the page changed meanwhile, nothing is approved. A part, connection or flow of a draft leads back to it, and draft=<id> in the address opens it.

Verified by tests of the tree, the approval (also on a combined map) and the shared address, and on the live map in Chrome with a small and a large draft, in dark and light, down to phone width.

Not checked in Firefox or on a real phone.
<!-- SECTION:FINAL_SUMMARY:END -->
