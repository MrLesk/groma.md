---
id: TASK-765
title: List drafts and approve them on the web map
status: In Progress
assignee:
  - '@claude'
created_date: '2026-12-24T22:49:06Z'
updated_date: '2026-12-25T08:07:20Z'
field_updated_at:
  content: '2026-12-25T08:07:20.253Z'
  status: '2026-12-25T08:07:20.253Z'
  assignee: '2026-12-25T08:07:20.253Z'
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
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
A plan of forty parts cannot be judged part by part on the map. The person who approves it needs to find the draft, read its outcome, see everything it asks for in one place and say yes to exactly that. The web map has no list of drafts and shows a drafted part only by itself.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 A Drafts list on the map names every draft with its state: waiting for approval, approved, or how many of its parts are discovered.
- [ ] #2 An open draft shows its outcome and one tree of its parts by place. In a big draft the containers start closed and show how many parts they hold. Selecting a row selects the part on the map.
- [ ] #3 While a draft is open it stays clear and today's parts and other drafts step back. The parts it connects to stay readable.
- [ ] #4 The details of a drafted part lead back to its draft.
- [ ] #5 Approve opens a write view that says what gets built and approves exactly the page on screen. If the page changed meanwhile, nothing is approved and the person is told.
- [ ] #6 The list, the tree and the details mark drafted, approved and discovered parts the way the map does.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Acceptance criteria have objective verification evidence.
- [ ] #2 Relevant checks pass and changes remain task-scoped.
- [ ] #3 Public contracts or documentation are updated when behavior changes.
- [ ] #4 Implementation Plan reflects the final approach; correction history and verification are recorded in Implementation Notes.
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Core: a loaded draft carries the text of its plan, which is its page without the status and the places. Approving takes the draft's id and, from the map, the plan the person read. A different stored plan refuses the approval and stores nothing. The map's server gets the matching write route, also for a draft of a superproject that has no architecture of its own.
2. Selection: an open draft is one more kind of selection, next to architecture, a task and a flow. It is kept while the project has the draft and shared as draft=<id> in the address.
3. src/viewers/web/draft/ owns what the page shows of drafts: the Drafts list beside Tags, the draft's pane with its outcome, its state, one tree of its parts by place and its connections, and the small piece of map that marks a part in both. Approve is described as data in organisms/commands.ts like every pane write.
4. Map: an open draft dims everything else with the same look as a tag focus. A tag focus that a person sets wins. The names of that look in the map painter become neutral, because it no longer belongs to tags alone.
5. Details of a drafted part say drafted or approved and link back to the draft, with what the draft changes about a part that exists.
6. Docs: docs/viewers/web/index.md describes the list, the pane, the address and the write.
7. Verify on the live map in the dark and the light theme: list, tree, selection, dimming, approval, refused approval, address, Escape, narrow window.

Tests (rule, wrong result, gap):
- Approve approves exactly the page on screen (criterion 5). Wrong: a plan that changed after the person opened it is approved. draft-pages.test.ts only approves the stored page. Extend its approval test with the plan text.
- A draft of a superproject can be approved on the combined map (criterion 5). Wrong: the write is refused because no project is found for the id. No test sends a draft id through the combined map's write target. Add one case next to the superproject drafts.
- The tree shows every part of a draft once, under the surface it stands on, with the count of a closed container (criterion 2). Wrong: a part is missing, stands under the wrong surface or is counted twice. Nothing covers it. One test on the function that builds the rows.
- A shared address opens the draft it names, and a draft that is gone is closed (criteria 2 and 4). Wrong: the link opens nothing or the pane keeps a removed draft. web-selection.test.ts covers tasks and flows only. Extend it.
<!-- SECTION:PLAN:END -->
