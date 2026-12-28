---
id: TASK-690
title: Add a script that draws the architecture as cards and wires in a terminal
status: Done
assignee:
  - '@claude'
created_date: '2026-12-01T06:02:00Z'
updated_date: '2026-12-01T07:12:00Z'
labels: []
dependencies: []
references:
  - scripts/card-map/main.ts
modified_files:
  - scripts/card-map/types.ts
  - scripts/card-map/text.ts
  - scripts/card-map/main.ts
  - scripts/card-map/place/drawn.ts
  - scripts/card-map/place/ports.ts
  - scripts/card-map/place/face.ts
  - scripts/card-map/place/pack.ts
  - scripts/card-map/place/depth.ts
  - scripts/card-map/route/grid.ts
  - scripts/card-map/route/route.ts
  - scripts/card-map/route/labels.ts
  - scripts/card-map/paint/palette.ts
  - scripts/card-map/paint/paint.ts
  - scripts/card-map/show/viewer.ts
  - scripts/card-map/show/select.ts
  - scripts/card-map/show/svg.ts
  - test-bun/card-map.test.ts
type: spike
ordinal: 724000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Alex liked a node-graph look for the map: cards with a kind chip, a name, a value row and port rows, joined by dashed wires that carry a label. He asked whether a terminal can draw the whole groma.md architecture that way ("Only this is going to tell us if it works as expected or not"). A throwaway outside the repository drew it in a dark and a light colour set, and after seeing its pictures he asked for a pull request. The throwaway lives in a session scratch folder that gets cleaned up. In the repository anyone can run it in a real terminal and on other projects, and judge it before deciding whether `groma view` should draw this way.

`groma view` does not change in this task. How the card map would enter `view` is undecided: whether it replaces the terminal plan, its colours instead of grey and one green, and its placement, which no longer mirrors the web map.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 `bun scripts/card-map/main.ts view`, run in a project with a groma directory, draws the root as cards: collapsed containers and island buildings on their islands, and one wire for each pair of drawn cards that share a relationship, ending on a port row of each card.
- [x] #2 Enter on a container card opens that container with every group open and its components as cards. Backspace returns to the root with that container selected. Arrows select the nearest card in the pressed direction, a click selects the card under it, and a selected card lights its wires and the cards at their far ends. The wheel, PgUp, PgDn, `<` and `>` move the window over a depth larger than it, Esc clears the selection, and `q` or Ctrl+C quits.
- [x] #3 A wire runs with right angles from port to port and never crosses a card or runs along a frame line.
- [x] #4 The viewer draws in a dark or a light colour set following the theme the terminal reports, `t` switches the set by hand, and `--theme dark` or `--theme light` fixes it.
- [x] #5 `stats` prints, for the root and every container, the size in cells and the routing numbers: wires, wires without a path, cells two wires share, crossings and labels placed.
- [x] #6 `svg <depth> <file>` writes one whole depth as a picture.
- [x] #7 For this repository the cells drawn match the throwaway Alex saw, cell for cell, at the root and in every container, in both colour sets.
- [x] #8 `groma view`, the architecture scan and the published package are unchanged.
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
1. Port the throwaway to typed TypeScript under `scripts/card-map/`, one folder per step: `place/` (what a depth draws, port sides, card faces, packing), `route/` (ground, paths, labels), `paint/` (palettes, cells), `show/` (viewer, selection, SVG). `types.ts` holds the input and the placed depth every later step reads. `scripts/` is linted and type-checked by `bun run check` and is excluded from the architecture scan and the published package, so `groma view` and the map of this repository stay as they are.
2. Leave out what the pictures Alex saw did not use: the placement on the shared sheet, the depth with one open group, the PNG path through a local browser, and the contrast table.
3. Replace the project-specific parts with rules that hold for any project and draw the same picture here: chips follow the order tags are written in, and a tag takes its colour by its alphabetical place among the project tags instead of a list of this repository's five tag names.
4. Build the viewer on the terminal toolkit `groma view` uses (keys, mouse, light or dark theme and its changes) instead of hand-written escape codes, and take arrow selection from `nearestInDirection`, the rule `groma view` uses for its boxes.
5. Prove the port draws the same cells as the throwaway: paint every depth in both colour sets, with and without a selection, from both, and compare cell by cell.
6. Run `bun run check`, then walk the viewer in a headless terminal with `tui-test`.

Tests (rule, wrong result, gap):
- Rule: a wire runs on free ground from port to port, never on a card and never along a frame line (acceptance criterion 3). Wrong result: a path cell inside a card, or two neighbouring path cells on one frame line, after a change to the ground flags or the entry rule. Gap: nothing covers the router; the test routes the large fixture at its root and in one container and checks every path cell. A smaller fixture cannot show a wire following a frame line, because the step prices alone keep wires off frames there.
- Rule: every pair of drawn cards that share a relationship gets one wire, and a relationship of a component inside a container that is not open ends on that container's card (criterion 1). Wrong result: at the root two related components in different containers draw no wire, or one wire per direction. Gap: nothing covers it; the test places the root of the fixture whose two containers call each other in both directions.
- Rule: Enter opens the selected container and Backspace returns to the root with it selected (criterion 2). Wrong result: Enter leaves the root drawn, or Backspace loses the selection. Gap: nothing covers the viewer; the test drives it on the test renderer and reads the status row.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Ported to `scripts/card-map/` (16 files) with three tests in `test-bun/card-map.test.ts`.

Equality with the throwaway: both were run against this branch's architecture and compared in one process. Placement (bounds, ports, chips, rows), routes (paths, labels, counts) and painted cells are identical: 392 pictures (root and five containers, dark and light, no selection and every card selected in turn), 15,574,440 cells, no difference.

Changes that keep the picture: chips follow the written order of tags (all eight multi-tag components here are written in the order the throwaway sorted them); a tag takes one of five colours by its alphabetical rank among the project tags (here map, scanning, terminal, web, work get the throwaway's pink, blue, yellow, teal, orange); the path search uses the sheet router's `SearchQueue`; of two router rules that both kept wires off frame lines, one remains (a frame line is crossed at a right angle).

Viewer: built on the toolkit `groma view` uses. Walked in a headless 200x60 terminal with `tui-test`: root, arrows, Enter into the application container, Backspace, PageUp, PageDown, `<`, `,`, `>`, wheel in three directions, click, `t`, Esc, `q` and Ctrl+C (exit 0). Theme: a silent terminal stays dark; a simulated white background answer turns it light; a simulated change report followed by a dark answer turns it dark while running; `--theme dark` stays dark through a white answer. The toolkit asks for both the foreground and the background colour and draws the nearest of 256 colours when the terminal does not declare true colour (`COLORTERM`); with it declared the capture holds the palette's exact colours.

Tests: each fails when its rule is broken on purpose (cards not blocking, frame lines followable, port offset by one cell, opposite directions as two wires, no card for an undrawn element, Enter not opening, Backspace dropping the selection).

Reviews (one cold simplicity review, one full-context review, run together) found no defect in what this repository draws. Applied: folders per step; `flat` and `upright` as the only words for the two ways a line runs; routes and wire ends keyed by wire instead of joined by array index; `measure` as the only writer of sizes in packing; removed `Route.bends`, `Card.collapsed` (always `kind === container`), the line rank (lit wires are marked last instead) and the viewer's paint cache; one `act` wrapper so every input draws; arrow selection through `nearestInDirection` from the terminal viewer; named numbers for the gaps in packing and for a card's text inset; comments corrected where they said more than the code. The cold review reproduced one overflow that needs a component with four tags on a 34-cell card: a chip that would pass the end of the top line is now left out. After these changes placement, routes and painted cells are again identical to the throwaway in all 392 pictures.

Left as they are, each named in a file header: the line drawing in `paint/paint.ts` follows `LineCanvas` of the terminal viewer, and `place/drawn.ts` answers the same question as the private `sheetShapes` there. Sharing either means changing a `groma view` file, which this task does not do.

Readability gate (`codehygiene`): two passes, clean.

Final state: `bun run check` passes (964 pass, 67 skip, 0 fail; the two lint warnings it prints are in files this task does not touch). The viewer was walked again after the review changes, in a 200x60 headless terminal that declares true colour: arrows at the root and inside the application container, Enter, Backspace, PgUp, PgDn, `<`, `>`, `,`, `.`, the wheel, a click on a card and on the status row, Esc, `t`, `q` and Ctrl+C; the capture holds the palette's exact colours. Theme following was repeated on the final code with simulated answers: silent stays dark, white turns light, a reported change followed by a dark answer turns dark, and `--theme light` stays light through a black answer. No real terminal was used, so the theme report of an actual terminal is not verified.

Criterion 8: nothing under `src/`, `plugins/` or `packages/` changed; `groma/config.json` excludes `/scripts/` and `/test-bun/` from the scan and `git status --short groma/` is empty; the published packages are built from `scripts/npm/cli.cjs`, README, LICENSE and the binaries compiled from `src/cli.ts`.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Added `scripts/card-map/`, an experiment beside `groma view` that draws the architecture as cards with port rows joined by dashed wires, in a dark and a light colour set, with a viewer (`view`), routing numbers (`stats`) and a whole-depth picture (`svg`). It is a typed port of the throwaway Alex saw and paints the same cells for this repository. `groma view`, the scan and the published package are unchanged.

Open, for Alex: whether `groma view` should draw this way, the colours (own palettes instead of the terminal's colours and one green), and the packed placement, which does not mirror the web map. Known limits: no flows, work markers, panes, search or history; text is counted one cell per character; a terminal without true colour gets the nearest of 256 colours; theme following was checked with simulated terminal answers only. Two pieces follow code of the terminal viewer without sharing it (`LineCanvas`, `sheetShapes`); sharing them means changing `groma view` files.
<!-- SECTION:FINAL_SUMMARY:END -->
