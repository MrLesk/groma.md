---
id: TASK-764
title: Lay drafts over the map without moving today's parts
status: Done
assignee:
  - '@claude'
created_date: '2026-12-24T22:49:04Z'
updated_date: '2026-12-25T17:04:08Z'
field_updated_at:
  status: '2026-12-25T10:21:42.563Z'
  assignee: '2026-12-25T00:40:12.848Z'
  content: '2026-12-25T17:04:08.642Z'
labels: []
milestone: m-7
dependencies:
  - TASK-763
references:
  - map-placement
  - map-painting
priority: high
type: feature
ordinal: 794000
workflow_history:
  - at: '2026-12-24T22:49:06Z'
    status: To Do
  - at: '2026-12-25T00:40:12Z'
    from: To Do
    status: In Progress
  - at: '2026-12-25T10:21:31Z'
    checked: {ac: [1, 2, 3, 4, 5, 6], dod: [1, 2, 3, 4]}
  - at: '2026-12-25T10:21:42Z'
    from: In Progress
    status: Done
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
A drafted part is packed like a real one today, so drafting four parts on the map of this repository moves 111 of its 124 buildings, in 25 different ways. At the opening view a drafted part is a grey plate of a few pixels, and an approved part cannot be told from a real one. A person who reviews a plan has to recognize the map they know and see at once what is only planned.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Groma arranges today's parts as if no draft existed and then lays each draft over them. A map without drafts keeps every coordinate it has.
- [x] #2 A drafted part takes free room on its surface near the parts it connects to. Where there is none, everything beyond one line moves aside in one piece, and surfaces grow to fit.
- [x] #3 Places stored in the page are used, and the same page over the same map always gives the same arrangement.
- [x] #4 A draft for an empty project gets Groma's ordinary arrangement.
- [x] #5 In Iso, 2D and Layers, in dark and light, drafted parts are dashed, hollow and as large as real ones. Approved parts have a solid foundation, approved surfaces solid corners, and approved people and external systems a solid rim, with no line through a name.
- [x] #6 A part that a draft changes keeps its full body with a dashed line around it, and one that goes away is crossed out. No draft uses a color of a comparison or the selection.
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
1. src/sheet/building.ts measures one building, because arranging and laying both need it. A planned component has no code to measure and stands three units high, like an average one.
2. src/sheet/drafts/ lays drafts over a map that Groma has arranged:
   - boxes.ts reads a finished arrangement as boxes that stand on each other, and writes it back. Moving a box moves everything on it. surface.ts says what a surface needs around its contents.
   - insert.ts stands one box on a surface: at the cheapest cell near the wished one, where a cell costs its distance and the cells that everything beyond it has to move. Surfaces grow to fit and push aside what they reach.
   - lay.ts decides what is laid, in which order and near what. Today's parts (asked for by no draft, on surfaces no draft asks for) are arranged by placeWorld. Each draft is arranged alone, as if none of it were built, and its pieces are laid over the map. What was found on a drafted surface follows. At last every building gets the size it has by now, so nothing jumps while a draft is built.
   - A surface with nothing on it takes its new contents as Groma arranged them, so a draft for an empty project gets the ordinary arrangement.
   - A part with a stored place is laid at that place, before the parts without one.
3. src/sheet/scene.ts uses it, so the web map, its comparisons and covers show the same arrangement.
4. src/drafts/marks.ts says for each part whether it is drafted, approved, changed or going away. Every sheet item carries its draftMark, so no painter looks a draft up.
5. iso/painting/drafts.ts draws the marks: dashed and hollow, a solid foundation, corners or rim when approved, a dashed line around a changed part, a cross over one that goes away. The rules for comparison colors stay stronger.
6. The product model and the viewer docs describe the arrangement and the look.

Tests in test-bun/sheet-drafts.test.ts, each with its rule, the wrong result it detects and the gap
- Criterion 1: a draft on a map moves no part of today when there is room, and a map without drafts equals the arrangement without this step. Wrong result: Groma repacks a container around a planned part. No test had a draft on a sheet before.
- Criterion 2: without room, everything beyond one line moves by the same distance, nothing overlaps and every surface holds its contents. Wrong result: overlaps or single parts that jump.
- Criterion 3: a stored place is where the part stands, counted from the corner of its surface, and laying the same page twice gives the same sheet. Wrong result: places are ignored.
- Criterion 4: a draft for an empty project has the coordinates that the same parts have on an ordinary map. Wrong result: parts laid one by one.
- Built parts: accepting a part leaves the corner of every other drafted part where it is, apart from neighbors that a larger building pushes. Wrong result: the plan rearranges while it is built.
- Marks: a part that a draft changes, one that goes away, a drafted and an approved one each get their own mark. The look follows from it and was checked by eye.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Evidence for the criteria
- 1: sheet-drafts "a draft takes free room and moves nothing that stands today". Five maps without drafts (Groma's own among them) have the same coordinates as in groma 1.0.0.
- 2: "without free room, everything beyond one line moves aside in one piece". 190 random drafts over real maps: no overlap, no part outside its surface, no connection without a route.
- 3: "a part stands where its page places it, and the same page gives the same map". The random drafts also gave the same map every time.
- 4: "a draft for an empty project is arranged like every other map".
- 5: looked at in Chrome in Iso, 2D and Layers, dark and light, on a planned product with 44 components, on Groma's own map and on a shop; Iso, 2D and Layers also in WebKit.
- 6: "the map marks what each draft plans, changes and takes away". Looked at on a map with a changed part, a part that goes away, a comparison, a selection and a lit flow at the same time: the comparison keeps its colors and no draft has one.

Correction history
- The solid part of an approved building was a closed shape in the first mockup and looked like a roof. Only walls are solid now, from the bottom up, and no line crosses a name.
- The folder was called overlay, a name that says nothing about drafts. It is src/sheet/drafts/ now, and the field on the sheet is draftMark, so it cannot be taken for the id of a draft.
- The work is limited to the web map. Nothing under src/viewers/tui is changed. The terminal map shares the sheet, so it gets the arrangement and keeps its own look.

Limits
- A part whose code is larger than its drafted box pushes its neighbors a few cells when it is discovered.
- Not looked at in Firefox.

Reviews: the cold simplicity review and the full-context review covered this task together with TASK-763 and TASK-765. Their findings are applied.

Checks: typecheck, lint and the complete fast and Node suites at this commit. TASK-763 names the tests that ran into a time limit.

Found while showing it on large maps, after Done
- Laying four parts on a container with 381 components took 59 seconds, now under one. Only a place that is not already farther from the wish than the best one costs is priced. 241 random drafts on five maps got the same arrangement before and after.
- In 2D the foundation of an approved building was not painted, because a rule for surfaces also hid it.
- An approved system, container or group had a light wash and looked fuller than one that exists. Only its corners are solid now.
- The cross ran through the name of a building that goes away. A piece of roof now lies under the name, so the cross stops there.
- Four parts for a draft panel on the map of Groma itself move 67 of 124 buildings by 6 or 7 cells. Arranged together all 124 moved, in 22 directions.

- An approved person or external system had a whole solid rim and looked fuller than a real one. Every building has the same thin foundation now.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
A draft no longer rearranges the map. Groma arranges today's parts as if no draft existed and lays each draft over them: into free room near what it connects to, or beside one line beyond which everything moves in one piece. Stored places are used, and a draft for an empty project gets the ordinary arrangement. Drafted parts are dashed and hollow without a color, approved ones stand on a solid foundation, changed ones have a dashed line around them and ones that go away are crossed out.

Verified by six tests of the arrangement and its marks, 190 random drafts over real maps without an overlap, the same coordinates as groma 1.0.0 on five maps without drafts, and by eye in Iso, 2D and Layers in dark and light.

Limit: a part whose code is larger than its drafted box moves its neighbors a few cells when it is discovered.
<!-- SECTION:FINAL_SUMMARY:END -->
