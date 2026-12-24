---
id: TASK-771
title: Zoom the terminal map between C4 levels
status: Done
assignee:
  - '@claude'
created_date: '2026-12-24T23:22:10Z'
updated_date: '2026-12-24T23:23:03Z'
field_updated_at:
  content: '2026-12-24T23:23:02.080Z'
  status: '2026-12-24T23:23:03.449Z'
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
ordinal: 794000
workflow_history:
  - at: '2026-12-24T23:22:11Z'
    status: In Progress
  - at: '2026-12-24T23:23:02Z'
    checked: {ac: [1, 2, 3, 4, 5, 6, 7, 8, 9], dod: [1, 2, 3, 4]}
  - at: '2026-12-24T23:23:03Z'
    from: In Progress
    status: Done
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The terminal map draws the web sheet as one line drawing, so it runs out of cells: opening the largest container of this repository at 200 columns names 3 of its 82 components and still runs off the screen. Alex tried several renderers and none satisfied him. On 2026-12-24 he answered a runnable mock-up of a map that zooms between the C4 layers with "Build it. Its own pull request replaces today's terminal map; editing comes later".

The terminal keeps the places of the web map and shows as much text as the window holds. Each zoom opens one more C4 level, one line per component when two do not fit, and the closest zoom looks more or less like the web map. Everything the terminal viewer does today keeps working on the new map. Editing, filtering by tag, comparing revisions, group details and project review stay out of the terminal for now.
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
Approach, from the mock-up Alex answered with "Build it":

1. Zoom. The viewer state holds a zoom (system, containers, components, close-up) instead of the level context/components, and may have no chosen element. An element a zoom does not draw is stood for by the nearest element around it; the state remembers the one chosen closer in.
2. Layout. `partsOf` reads from the shared sheet what a zoom draws (surfaces, lists of names, cards). `pack` cuts the boxes in two along the gaps of the web map, over and over, and keeps every size worth having. System, Containers and Components are tried at densities from roomy to tight. Each density has one number for the text and ground it leaves out; the places it bends are added, and the density that fits and loses the least wins. Close-up keeps the places and is moved over. The layout is made for the whole terminal, so opening a pane never moves a box.
3. Routes. One route per pair of drawn ends, found on terminal cells around every box and text. At Components the lit routes lead from name to name.
4. Window. One function, `nextCamera`, decides where the window goes after a change: a new zoom centres on the chosen element, a new choice moves it just far enough, a pane or a live update keeps the middle of the window where it was, and a place the reader moved it to stays.
5. Drawing. The map is painted into its own cells with the colors of the web themes mixed on the background the terminal reports, then copied to the toolkit buffer. A zoom shows each box growing out of the box that held it.
6. Screen. Path and zooms in the top row, the map without a frame, and three rows below: the chosen element, its neighbours, the keys. Panes start folded at every width because the map needs the room; their content does not change.
7. Search, flows, relationships, tasks, revisions and live updates move from levels and projections to the zoom. `projection*.ts`, the box drawing in `molecules/`, `organisms/` and `atoms/lines.ts` go away, and so does `setView`, which nothing calls.

OKF and C4: the zooms are the C4 levels system context, containers and components; Close-up is the component level drawn larger, not a code level. Actors and external systems stay beside the system at every zoom. Nothing stored changes: the map only reads elements, groups and relationships, so an ordinary Markdown reader is not affected. Groups and the Unidentified container stay display surfaces, never elements.

Test plan (rule, wrong result, gap):
- What each zoom draws (AC 1). Wrong: a component missing at Components, or drawn outside its container. The old projection tests cover two levels that no longer exist, so they are replaced.
- Places and boxes (AC 1). Wrong: boxes overlap, text is wider than its box, or two neighbours of the sheet swap sides.
- Opening zoom and zooming with a chosen element (AC 2, 3). Wrong: opens on a map that runs off the screen, or loses the chosen component on the way out and back in.
- Routes (AC 6), on the openclaw and large fixtures. Wrong: a route through a box or a name, an end that does not touch its box, two unrelated routes along one line.
- Arrows and window (AC 5), on the large fixture. Wrong: an element no arrow reaches, a chosen element outside the window, a pane that moves boxes.
- Flow steps and task marks on the box that draws them (AC 7), extending the existing flow and work tests.
- The session with keys and mouse in the test renderer (AC 3 to 5). Wrong: a double click, a drag or a zoom name does nothing. No test drives the mounted viewer today.

Added after the review, each reproduced first and failing before its fix:
- What a live update leaves lit, found and drawn (AC 7). Wrong: the viewer stops with an error when the step being read is gone, an open search offers elements that are gone, or the dots of a lit flow paint over the invitation of an emptied project. No test updated the viewer in these states.
- Escape in a search (AC 7). Wrong: the map stays where the last match was. The existing search test compared only the zoom and the chosen element.
- Room for long names (AC 1), on a world with two long names beside a higher list. Wrong: a name drawn over the edge of its list. No fixture has such names.
- One lit relationship (AC 7). Wrong: after Enter follows it, choosing another element lights only the old pair instead of everything that element uses. The existing test ended at the followed element.
- How in a revision that opens slowly (AC 7). Wrong: the tab stays without declarations until the next key. No test opened a revision in the mounted viewer.
- A wider terminal while a source covers the map (AC 3). Wrong: the map stays hidden until the next key. No test changed the size of the terminal.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
The map keeps up to three open cells around its boxes, at least one row, so that routes around the outermost boxes stay on the map. Text on the green of a selected row has the paper color, because terminals answer the default background as a text color with their normal text color.

The review of the finished map changed how a density is picked: each one now has a number for what it leaves out. Bent places alone had decided before, and at 280x76 the map showed names only although a line of description fitted.

Corrected after the full-context review: the viewer stopped with an error when a live update removed the step being read; an open search offered elements that were gone; the dots of a lit flow painted over the invitation of an emptied project; Escape in a search left the map where the last match was; a long name was drawn over the edge of its list.

Corrected after the cold review: a relationship lit with Space stayed lit after another element was chosen; the How tab stayed empty in a revision that opens slowly; a map hidden behind a source did not come back when the terminal got wider. Two densities and one of the two ways to pack boxes were removed because no map needed them. Not taken: moving the `navigation*.ts` files into a folder of their own, which would only add to this diff.

Verification on the final state:
- The parts of `bun run check`: Biome, the scrollbar lint, TypeScript, 29 Node tests and 1,035 Bun tests pass; 68 Bun tests skip because the scanner toolchain or the packaged build they need is not present here.
- Criteria 1 to 7 by the tests in the plan, and in the running viewer with `tui-test` and in tmux.
- Criterion 1: all 120 components of this project are named on one 200x56 screen, and each has a line of description at 280x76. Close-up draws a route for all 881 connected pairs in seven projects.
- Criterion 6: a script followed 2,440 routes at the first three zooms, over four projects and six terminal sizes. Each runs from beside its source to beside its target. Two relationships between whole lists found no way, so they have no route; the rows under the map name them.
- Criterion 8: screenshots in a dark and in a light terminal beside the web map.

Not tried: a native terminal such as Ghostty or macOS Terminal. In a terminal with only 256 colors the zones turn grey.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
`groma view` draws the map at four zooms: System, Containers and Components each open one more C4 level, fit the terminal and keep the places of the web map as far as there is room, and Close-up draws every component as a card with all routes. It opens at the closest zoom that shows everything, a chosen element stays chosen through every zoom, and the rows under the map name what it uses and what uses it. Search, flows, tasks, revisions, details, the hierarchy, plugin settings and live updates work on the new map; the previous one is gone.

Console messages no longer print over the map. Editing, filtering by tag, comparing revisions, group details and project review are not in the terminal.
<!-- SECTION:FINAL_SUMMARY:END -->
