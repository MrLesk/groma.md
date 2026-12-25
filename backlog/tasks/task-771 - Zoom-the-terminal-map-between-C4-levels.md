---
id: TASK-771
title: Zoom the terminal map between C4 levels
status: Done
assignee:
  - '@claude'
created_date: '2026-12-24T23:22:10Z'
updated_date: '2026-12-25T17:57:12Z'
field_updated_at:
  status: '2026-12-25T17:57:12.230Z'
  content: '2026-12-25T17:57:12.230Z'
labels: []
dependencies: []
modified_files:
  - src/viewers/tui/map/zoom.ts
  - src/viewers/tui/map/layout/parts.ts
  - src/viewers/tui/map/layout/text.ts
  - src/viewers/tui/map/layout/densities.ts
  - src/viewers/tui/atoms/text.ts
  - src/viewers/tui/panes/text.ts
  - src/viewers/tui/map/layout/arrangement.ts
  - src/viewers/tui/map/layout/cuts.ts
  - src/viewers/tui/map/layout/pack.ts
  - src/viewers/tui/map/layout/arranger.ts
  - src/viewers/tui/map/layout/layout.ts
  - src/viewers/tui/map/routes/directions.ts
  - src/viewers/tui/map/routes/wires.ts
  - src/viewers/tui/map/routes/traffic.ts
  - src/viewers/tui/map/routes/router.ts
  - src/viewers/tui/map/routes/way-finder.ts
  - src/themes/mix.ts
  - src/viewers/web/atoms/theme.ts
  - src/viewers/web/iso/painting/style.ts
  - src/viewers/tui/map/lit.ts
  - src/viewers/tui/map/map.ts
  - src/viewers/tui/map/drawing/cells.ts
  - src/viewers/tui/map/drawing/pen.ts
  - src/viewers/tui/map/drawing/boxes.ts
  - src/viewers/tui/map/drawing/names.ts
  - src/viewers/tui/map/drawing/routes.ts
  - src/viewers/tui/map/drawing/marks.ts
  - src/viewers/tui/map/drawing/paint.ts
  - src/viewers/tui/map/drawing/morph.ts
  - src/brand.ts
  - src/viewers/tui/map/stops.ts
  - src/viewers/tui/map/camera.ts
  - src/viewers/tui/map/moving-map.ts
  - src/viewers/tui/map/pointer.ts
  - src/viewers/tui/layout.ts
  - src/viewers/tui/navigation-lit.ts
  - src/viewers/tui/navigation-map.ts
  - src/viewers/tui/navigation-selection.ts
  - src/viewers/tui/navigation.ts
  - src/viewers/tui/navigation-tree.ts
  - src/viewers/tui/navigation-search.ts
  - src/viewers/tui/navigation-details.ts
  - src/viewers/tui/flow-navigation.ts
  - src/viewers/tui/work/model.ts
  - src/viewers/tui/keys.ts
  - src/viewers/tui/panes/bands.ts
  - src/viewers/tui/panes/hints.ts
  - src/viewers/tui/panes/chrome.ts
  - src/viewers/tui/atoms/theme.ts
  - src/viewers/tui/panes/screen.ts
  - src/viewers/tui/panes/view.ts
  - src/viewers/tui/terminal-viewer.ts
  - src/view-host.ts
  - src/viewers/tui/panes/hierarchy.ts
  - src/viewers/tui/navigation-history.ts
  - src/viewers/tui/work/navigation.ts
  - src/viewers/tui/organisms/empty.ts
  - src/viewers/tui/projection.ts
  - src/viewers/tui/projection-camera.ts
  - src/viewers/tui/projection-motion.ts
  - src/viewers/tui/projection-routes.ts
  - src/viewers/tui/projection-sheet.ts
  - src/viewers/tui/projection-spacing.ts
  - src/viewers/tui/paint.ts
  - src/viewers/tui/flow.ts
  - src/viewers/tui/navigation-spatial.ts
  - src/viewers/tui/organisms/world.ts
  - src/viewers/tui/molecules/building.ts
  - src/viewers/tui/molecules/surface.ts
  - src/viewers/tui/molecules/route.ts
  - src/viewers/tui/molecules/flow-marker.ts
  - src/viewers/tui/molecules/work-marker.ts
  - src/viewers/tui/atoms/lines.ts
  - src/viewers/tui/atoms/visible.ts
  - src/viewers/tui/atoms/cell.ts
  - src/types.ts
  - src/viewers/flows.ts
  - scripts/card-map/show/select.ts
  - scripts/card-map/show/viewer.ts
  - scripts/card-map/paint/paint.ts
  - scripts/card-map/place/drawn.ts
  - scripts/card-map/paint/palette.ts
  - test-bun/helpers.ts
  - test-bun/map-layout.test.ts
  - test-bun/map-routes.test.ts
  - test-bun/projection.test.ts
  - test-bun/container-layout.test.ts
  - test-bun/projection-routes.test.ts
  - test-bun/map-navigation.test.ts
  - test-bun/panes.test.ts
  - test-bun/chrome.test.ts
  - test-bun/keys.test.ts
  - test-bun/navigation.test.ts
  - test-bun/tree.test.ts
  - test-bun/tui-source.test.ts
  - test-bun/work-folding.test.ts
  - test-bun/relationship-navigation.test.ts
  - test-bun/routes.test.ts
  - test-bun/flow-navigation.test.ts
  - test-bun/work.test.ts
  - test-bun/unidentified-container.test.ts
  - test-bun/large-world.test.ts
  - test-bun/terminal-session.test.ts
  - docs/viewers/tui/index.md
  - docs/viewers/tui/interaction-spec.md
  - docs/viewers/tui/validation.md
  - docs/viewers/index.md
  - docs/viewers/creating-a-plugin.md
  - docs/agent-instructions/relationships.md
  - docs/historical-investigations.md
  - groma/groups/cli-terminal-map.md
  - groma/systems/groma-md/containers/cli/components/tui-flow-reader.md
  - groma/systems/groma-md/containers/cli/components/tui-navigation.md
  - groma/systems/groma-md/containers/cli/components/tui-paint.md
  - groma/systems/groma-md/containers/cli/components/tui-panels.md
  - groma/systems/groma-md/containers/cli/components/tui-projection.md
  - groma/systems/groma-md/containers/cli/components/ui-themes.md
  - groma/systems/groma-md/containers/cli/components/tui-layout.md
  - groma/systems/groma-md/containers/cli/components/tui-routes.md
  - src/viewers/tui/map/bounds.ts
  - src/viewers/tui/atoms/colors.ts
  - src/viewers/tui/map/drawing/empty.ts
  - src/viewers/tui/map/routes/obstacles.ts
  - src/viewers/tui/panes/code.ts
  - src/viewers/tui/panes/details.ts
  - src/viewers/tui/plugin-settings.ts
  - src/viewers/tui/work/rows.ts
  - src/work/pins.ts
  - src/viewers/tui/choices.ts
  - src/viewers/atoms/kind.ts
  - src/viewers/web/organisms/details.ts
  - src/viewers/tui/tree.ts
  - src/search.ts
  - src/viewers/web/search/model.ts
  - src/history/revisions.ts
  - src/viewers/tui/model.ts
  - test-bun/web-revisions.test.ts
ordinal: 794000
workflow_history:
  - at: '2026-12-24T23:22:11Z'
    status: In Progress
  - at: '2026-12-24T23:23:02Z'
    checked: {ac: [1, 2, 3, 4, 5, 6, 7, 8, 9], dod: [1, 2, 3, 4]}
  - at: '2026-12-24T23:23:03Z'
    from: In Progress
    status: Done
  - at: '2026-12-25T15:19:13Z'
    from: Done
    status: In Progress
  - at: '2026-12-25T17:57:12Z'
    from: In Progress
    status: Done
    checked: {ac: [10, 11, 12, 13, 14, 15, 16]}
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The terminal map draws the web sheet as one line drawing, so it runs out of cells: opening the largest container of this repository at 200 columns names 3 of its 82 components and still runs off the screen. Alex tried several renderers and was satisfied with none. On 2026-12-24 Alex answered a runnable mock-up of a map that zooms between the C4 layers with "Build it. Its own pull request replaces today's terminal map; editing comes later".

The terminal keeps the places of the web map and shows as much text as the window holds. Each zoom opens one more C4 level, one line per component when two do not fit, and the closest zoom looks more or less like the web map. Everything the terminal viewer does today keeps working on the new map. Editing, filtering by tag, comparing revisions and project review stay out of the terminal for now.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 groma view draws the map at four zooms, System, Containers, Components and Close-up: each of the first three opens one more C4 level and keeps the places of the shared sheet as far as the terminal has room, Components names every component inside its container and group, and Close-up draws every component as a box with its description and all routes.
- [x] #2 The map opens at the closest of Components, Containers and System that shows the whole architecture in the window, with nothing chosen.
- [x] #3 Enter and + zoom closer, Backspace and - zoom out and 1 to 4 pick a zoom; a double click, Ctrl with the wheel and a click on a zoom name do the same with the mouse. A chosen element stays chosen through a zoom: where it is not drawn, the element around it stands for it, and zooming closer returns to it.
- [x] #4 Choosing an element lights what it uses and what uses it, draws its routes from name to name at the Components zoom, and names both in the rows under the map.
- [x] #5 Arrow keys reach every name and every closed box that draws an element, the window follows the chosen element, and dragging, the wheel and Shift with an arrow move the map.
- [x] #6 Routes never cross a box or its text. Only routes with the same start or the same end share a line; any others only cross at a right angle.
- [x] #7 Search, flows with their steps, highlighted relationships, Backlog tasks, the revision list, details, hierarchy, project profile, plugin settings and live updates work at every zoom.
- [x] #8 Element colors are those of the web themes, on the background of the terminal, in dark and light terminals.
- [x] #9 The previous terminal map is removed, and the terminal viewer documentation describes the new one.
- [x] #10 Following a line on the map from its start to an arrowhead always names a relationship that exists, also where relationships go both ways, and a name that both uses the chosen element and is used by it carries a mark of its own. Components draws no line until something is lit.
- [x] #11 Enter on a system, a container or a group goes into it and chooses the first thing inside.
- [x] #12 An open pane covers no part of the map. The map is set out in the room beside it where it fits there, and is moved over where it does not; closing the pane brings the former places back.
- [x] #13 A group can be chosen with a click and found by the search, and is then described and lit like an element.
- [x] #14 Where several tasks stand on one box or name, work in progress is the one whose mark shows.
- [x] #15 The map shows as soon as the architecture is read: old revisions are listed when the revision list opens, and one is only checked when it is opened.
- [x] #16 At the first three zooms the boxes keep the places of the web map: one new source file moves hardly more neighbouring boxes to another side of each other than it does there. Where Components does not fit, it is moved over instead of being packed anew; System and Containers, which show everything at once, may then set boxes above each other.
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
Approach, from the mock-up that Alex answered with "Build it" and the review that Alex answered with "Fix all six":

1. Zoom. The viewer state holds a zoom (system, containers, components, close-up) instead of the level context/components, and may have nothing chosen. What can be chosen is an element or a group (`choices.ts`). What a zoom does not draw is stood for by the nearest box around it; the state remembers the one chosen closer in. Enter goes to the first thing inside an open system, container or group, else one zoom closer, and at Close-up to the details.
2. Layout. `partsOf` reads from the shared sheet what a zoom draws (surfaces, lists of names, cards). `pack` cuts the boxes in two along the gaps of the web map, over and over, so what stands left of a gap there stands left of it here, and a new file moves hardly anything. System, Containers and Components are tried at densities from roomy to tight. Each density has one number for the text and ground it leaves out; the places it bends are added, and the density that fits the room and loses the least wins. When none fits, System and Containers may fold rows, because they are for seeing everything at once. Components keeps its places and is moved over, as Close-up is.
3. Room. The map is set out in the room beside the open panes. Where it does not fit there it keeps the boxes of the whole width. The last 24 maps are kept, so closing a pane brings the former places back at once.
4. Routes. One route for each direction between two drawn ends, found on terminal cells around every box and text. Routes share a line only when they all leave one end or all arrive at one end, so any line followed to an arrowhead reads a real relationship. Components draws no route until something is lit; then they lead from row to row, and from the edge of a chosen system, container or group.
5. Window. One function, `nextCamera`, decides where the window goes after a change: a new zoom centres on what is chosen, a new choice moves it just far enough, a pane or a live update keeps the middle of the window where it was, and a place the reader moved it to stays.
6. Drawing. The map is painted into its own cells with the colors of the web themes mixed on the background the terminal reports, then copied to the toolkit buffer. A zoom shows each box growing out of the box that held it. A name that both uses what is chosen and is used by it has the mark `↔`.
7. Screen. Path and zooms in the top row, the map without a frame, and three rows below: what is chosen, its neighbours, the keys. Panes start folded at every width because the map needs the room.
8. Search, flows, relationships, tasks, revisions and live updates move from levels and projections to the zoom. Search also finds stored groups, with the group search the web map uses. Of several tasks at one place, one in progress gives the mark. The commits are listed when the reader opens the list, and one is only checked when it is opened. `projection*.ts`, the box drawing in `molecules/`, `organisms/` and `atoms/lines.ts` go away, and so does `setView`, which nothing calls.

OKF and C4: the zooms are the C4 levels system context, containers and components; Close-up is the component level drawn larger, not a code level. Actors and external systems stay beside the system at every zoom. Nothing stored changes: the map only reads elements, groups and relationships, so an ordinary Markdown reader is not affected. A group can be chosen, and stays supporting knowledge about its container: it is no element and no C4 level. The Unidentified container stays a display surface.

Test plan (rule, wrong result, gap):
- What each zoom draws (AC 1). Wrong: a component missing at Components, or drawn outside its container. The old projection tests cover two levels that no longer exist, so they are replaced.
- Places and boxes (AC 1). Wrong: boxes overlap, text is wider than its box, or two neighbours of the sheet swap sides.
- Opening zoom and zooming with a chosen element (AC 2, 3). Wrong: opens on a map that runs off the screen, or loses the chosen component on the way out and back in.
- Routes (AC 6), on the openclaw and large fixtures. Wrong: a route through a box or a name, an end that does not touch its box, two unrelated routes along one line.
- Arrows and window (AC 5), on the large fixture. Wrong: an element no arrow reaches, a chosen element outside the window.
- Flow steps and task marks on the box that draws them (AC 7), extending the existing flow and work tests.
- The session with keys and mouse in the test renderer (AC 3 to 5). Wrong: a double click, a drag or a zoom name does nothing. No test drives the mounted viewer today.

Added after the first reviews, each reproduced first and failing before its fix:
- What a live update leaves lit, found and drawn (AC 7). Wrong: the viewer stops with an error when the step being read is gone, an open search offers elements that are gone, or the dots of a lit flow paint over the invitation of an emptied project. No test updated the viewer in these states.
- Escape in a search (AC 7). Wrong: the map stays where the last match was. The existing search test compared only the zoom and the chosen element.
- Room for long names (AC 1), on a world with two long names beside a higher list. Wrong: a name drawn over the edge of its list. No fixture has such names.
- One lit relationship (AC 7). Wrong: after Enter follows it, choosing another element lights only the old pair instead of everything that element uses. The existing test ended at the followed element.
- How in a revision that opens slowly (AC 7). Wrong: the tab stays without declarations until the next key. No test opened a revision in the mounted viewer.
- A wider terminal while a source covers the map (AC 3). Wrong: the map stays hidden until the next key. No test changed the size of the terminal.

Added for "Fix all six", each failing on the code before it:
- Lines read from every start to every arrowhead (AC 10), on the openclaw and large fixtures and on relationships that go both ways. Wrong: a line that leads to an arrowhead no relationship has. The route test compared pairs of routes and let a shared line with two arrowheads pass.
- No route at Components until something is lit (AC 10). Wrong: lines between whole lists, which name no component. The test before it expected them. The mark `↔` was checked in pictures: `rolesOf`, which gives it, has a cognitive score of 3.
- Places at Components in a small window (AC 16). Wrong: one more file sets other boxes above each other. The places test allowed it at every zoom.
- Enter on a system, a container and a group (AC 11), and a click on a group (AC 13). Wrong: nothing inside is chosen, or the click chooses the container. The test of Enter had a component remembered from a closer zoom, and no test clicked a group.
- A map set out in the room beside a pane (AC 12). Wrong: the map keeps the width of the terminal and the pane hides its edge. The pane test expected exactly that.
- A group found by its title, which lights what leaves it (AC 13). Wrong: no match. Search tests knew elements only.
- Work in progress beside a task still to do (AC 14). Wrong: the mark of the task to do. The work test had one task at each place.
- When commits are listed, and one that cannot be read (AC 15). Wrong: they are listed at the start, or opening one stops the viewer. The session test got its commits with the model.
- A commit given up while it opens (AC 7). Wrong: the How tab lists the declarations of that commit, and it does not open when it is asked for again. No test gave one up.
- The panes after the list of commits took the place of the tasks (AC 7), extending the test of the tasks. Wrong: both panes stay open. That test closed the tasks with their own key only. The row of the hierarchy for a chosen group was checked in the running viewer: `treeRowId`, which gives it, has a cognitive score of 2.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
The map keeps up to three open cells around its boxes, at least one row, so that routes around the outermost boxes stay on the map. Text on the green of a selected row has the paper color, because terminals answer the default background as a text color with their normal text color.

Corrected after the first two reviews: the viewer stopped with an error when a live update removed the step being read; an open search offered elements that were gone; the dots of a lit flow painted over the invitation of an emptied project; Escape in a search left the map where the last match was; a long name was drawn over the edge of its list; a relationship lit with Space stayed lit after another element was chosen; the How tab stayed empty in a revision that opens slowly; a map hidden behind a source did not come back when the terminal got wider.

A third agent then used the finished map as a designer, a user and a product owner. Alex answered its findings with "Fix all six. On this pull request, plus the slow start; small things wait":
- Relationships that do not exist. One route stood for both directions and had two arrowheads. Where it shared a line with other routes, the second arrowhead seemed to belong to all of them. Now each direction has its own route, and only routes that all leave one end or all arrive at one end share a line. A name that both uses the chosen element and is used by it was marked only as used, which hid 61 of 260 users on the map of Backlog.md; it now has the mark `↔`.
- Places. System, Containers and Components were packed anew for every size, so one new file set other boxes above each other. The cuts now follow the gaps of the web map, a density pays for the places it bends, and Components is moved over instead of folded.
- Enter on a container kept the container chosen, and its routes crossed the whole map. It now chooses the first thing inside.
- Panes lay over the map. The map is now set out in the room beside them.
- Groups could be neither chosen nor found.
- A task to do hid work in progress on the same box.
- Every start checked all revisions of the architecture before it showed the map. They are now listed when the list opens, and one is checked when it is opened.

Corrected after the two reviews of these fixes:
- A commit given up while it still opened left the How tab on the code of that commit, which then could not be opened again. The viewer before this task had the same fault.
- With a group chosen, the hierarchy marked no row.
- The list of commits, opened from the tasks, left both panes open.
- A second id on everything the map draws, and a check in the search for routes that saved nothing, were removed. The drawn maps are the same.

Not taken from these reviews: looking for every route over the whole map at once. It needs less code, and 28% more processor time for the first Close-up of Backlog.md. A folder of its own for the `navigation*.ts` files would only add to this diff.

What this costs:
- In small windows the Components map is wider than before and is moved over more: this repository's takes 266 columns at 160x46 and below.
- The first Close-up of Backlog.md (266 relationships) takes 1.4 s of processor time instead of 1.0 s, because both directions need a way. This repository's (62) still takes 0.4 s.
- Where the map does not fit beside an open pane, its far edge is outside the window until it is moved.

Measured on the final state, with scripts outside the repository, on this repository's map and on that of Backlog.md:
- Criterion 10: every drawn line was followed from its start to every arrowhead it leads to, at 120x36 and 200x56, at Containers, Components and Close-up, with nothing chosen and with each element chosen. None named a relationship that does not exist. The code before showed 470 such pairs in the Close-up of Backlog.md, and lit a false arrow for 29 of its 71 components.
- Criterion 14: 3 of 7 components with work in progress on Backlog.md showed the task to do. Now all show the work in progress.
- Criterion 15: the first map of this repository (240 revisions) needs 1.0 s of processor time instead of 14.7 s.
- Criterion 16: of the pairs of neighbouring boxes at Components, a new component moves at most 13% to another side of each other on Backlog.md (21% before, 8% in the browser) and at most 2% here (15% before, 2% in the browser), over six window sizes from 80x24 to 240x66.
- Criteria 11, 12, 13 and 15 also in a real terminal with `tui-test`, at 120x36 and 200x56.

Checks: Biome, the scrollbar lint, TypeScript, 31 Node tests and 1,047 Bun tests pass; 68 Bun tests skip because the scanner toolchain or the packaged build they need is not present here.

Seen and left alone, because `main` does the same: on Backlog.md the map shows early and then gives no answer for 2 to 3 s, while the React and TypeScript scanners of the first scan run in the viewer's own process.

Not tried: a native terminal such as Ghostty or macOS Terminal. In a terminal with only 256 colors the zones turn grey.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
`groma view` draws the map at four zooms. System, Containers and Components each open one more C4 level and keep the places of the web map: System and Containers fold rows to fit the window, Components is moved over where it does not fit. Close-up draws every component as a card with all routes. The map opens at the closest zoom that shows everything, and a chosen element stays chosen through every zoom.

Any line can be followed from its start to an arrowhead and then names a relationship that exists. Choosing an element or a group lights what it uses and what uses it, Enter goes into it, and open panes stand beside the map. Search, flows, tasks, revisions, details, the hierarchy, plugin settings and live updates work on the new map; the previous one is gone. The map shows as soon as the architecture is read, because old revisions are only checked when they are opened.

Console messages no longer print over the map. Editing, filtering by tag, comparing revisions and project review are not in the terminal.
<!-- SECTION:FINAL_SUMMARY:END -->
