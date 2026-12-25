---
id: TASK-764
title: Lay drafts over the map without moving today's parts
status: In Progress
assignee:
  - '@claude'
created_date: '2026-12-24T22:49:04Z'
updated_date: '2026-12-25T08:00:00Z'
field_updated_at:
  status: '2026-12-25T00:40:12.848Z'
  assignee: '2026-12-25T00:40:12.848Z'
  content: '2026-12-25T08:00:00.061Z'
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
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
A drafted part is packed like a real one today, so drafting four parts on the map of this repository moves 111 of its 124 buildings, in 25 different ways. At the opening view a drafted part is a grey plate of a few pixels, and an approved part cannot be told from a real one. A person who reviews a plan has to recognize the map they know and see at once what is only planned.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Groma arranges today's parts as if no draft existed and then lays each draft over them. A map without drafts keeps every coordinate it has.
- [ ] #2 A drafted part takes free room on its surface near the parts it connects to. Where there is none, everything beyond one line moves aside in one piece, and surfaces grow to fit.
- [ ] #3 Places stored in the page are used, and the same page over the same map always gives the same arrangement.
- [ ] #4 A draft for an empty project gets Groma's ordinary arrangement.
- [ ] #5 In Iso, 2D and Layers, in dark and light, drafted parts are dashed, hollow and as large as real ones. Approved parts have a solid foundation, approved surfaces solid corners, and approved people and external systems a solid rim, with no line through a name.
- [ ] #6 A part that a draft changes keeps its full body with a dashed line around it, and one that goes away is crossed out. No draft uses a color of a comparison or the selection.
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
Approach

1. src/sheet/building.ts: measuring one building moves out of place.ts (505 lines), because the overlay measures buildings too. A planned component has no code to measure and stands three units high, like an average one.
2. src/sheet/overlay/ lays drafts over a map that Groma has arranged:
   - boxes.ts reads a finished placement as boxes that stand on each other, and writes it back. Moving a box moves everything on it.
   - insert.ts stands one box on a surface: at the cheapest cell near the wished one, where a cell costs its distance and the cells that everything beyond it has to move. Surfaces grow to fit and push aside what they reach.
   - lay.ts decides what is laid, in which order and near what. Today's parts (asked for by no draft, on surfaces no draft asks for) are arranged by placeWorld. Each draft is arranged alone, as if none of it were built, and its pieces are laid over the map. What was found on a drafted surface follows. At last every building gets the size it has by now, so nothing jumps while a draft is built.
   - A surface with nothing on it takes its new contents as Groma arranged them, so a draft for an empty project gets the ordinary arrangement.
   - A part with a stored place is laid at that place, before the parts without one.
3. src/sheet/scene.ts uses the overlay, so the web map, its comparisons and covers show the same arrangement.
4. src/drafts/marks.ts says for each part whether it is drafted, approved, changed or going away. Every sheet item carries its mark, so no painter looks a draft up.
5. The web painters draw the marks: dashed and hollow, a solid foundation, corners or rim when approved, a dashed line around a changed part, a cross over one that goes away. The rules for comparison colors stay stronger.
6. The Markdown contract, the product model and the viewer docs describe the arrangement and the look.

Tests, each with its rule, the wrong result it detects and the gap

- Criterion 1: a draft on a map moves no part of today when there is room, and a map without drafts equals the arrangement without the overlay. Wrong result: Groma repacks a container around a planned part. No test has a draft on a sheet yet.
- Criterion 2: without room, everything beyond one line moves by the same distance, nothing overlaps and every surface holds its contents. Wrong result: overlaps or single parts that jump.
- Criterion 3: a stored place is where the part stands, counted from the corner of its surface, and laying the same page twice gives the same sheet. Wrong result: places are ignored.
- Criterion 4: a draft for an empty project has the coordinates that the same parts have on an ordinary map. Wrong result: parts laid one by one.
- Built parts: accepting a part leaves the corner of every other drafted part where it is, apart from neighbors that a larger building pushes. Wrong result: the plan rearranges while it is built.
- Marks: a part that a draft changes, one that goes away, a drafted and an approved one each get their own mark. Checked through the painted map, because the look follows from it.
<!-- SECTION:PLAN:END -->
