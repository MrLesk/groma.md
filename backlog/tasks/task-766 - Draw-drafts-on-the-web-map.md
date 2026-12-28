---
id: TASK-766
title: Draw drafts on the web map
status: Done
assignee:
  - '@claude'
created_date: '2026-12-24T22:49:07Z'
updated_date: '2026-12-26T01:37:58Z'
field_updated_at:
  status: '2026-12-26T01:37:58.241Z'
  assignee: '2026-12-25T20:07:05.955Z'
  content: '2026-12-26T01:37:52.942Z'
labels: []
milestone: m-7
dependencies:
  - TASK-765
references:
  - browser-map
  - web-editing
modified_files:
  - src/sheet/drafts/seam.ts
  - src/sheet/drafts/settle.ts
  - src/sheet/drafts/boxes.ts
  - src/sheet/drafts/surface.ts
  - src/sheet/drafts/insert.ts
  - src/sheet/drafts/lay.ts
  - src/sheet/drafts/places.ts
  - src/sheet/drafts/layer.ts
  - src/sheet/drafts/wish.ts
  - test-bun/sheet-drafts.test.ts
  - src/sheet/name-order.ts
  - src/sheet/place.ts
  - src/sheet/measure.ts
  - src/sheet/compose.ts
  - src/sheet/route/ports.ts
  - src/shared-islands.ts
  - src/drafts/resolve.ts
  - src/drafts/page.ts
  - src/drafts/edit.ts
  - src/drafts/store.ts
  - src/drafts/drawn.ts
  - src/authoring.ts
  - src/viewers/web/map-session.ts
  - src/viewers/web/data.ts
  - src/drafts/part-ids.ts
  - src/drafts/graph.ts
  - src/drafts/write-page.ts
  - src/drafts/names.ts
  - src/viewers/web/draft/parts-tree.ts
  - test-bun/draft-drawing.test.ts
  - test-bun/draft-pages.test.ts
  - docs/component-markdown.md
  - docs/agent-instructions/draft.md
  - docs/product-model.md
  - src/types.ts
  - src/viewers/web/atoms/kind-marks.ts
  - src/viewers/web/chrome/c4-filter.ts
  - src/viewers/web/drawing/tools.ts
  - src/viewers/web/drawing/bar-names.ts
  - src/viewers/web/drawing/bar.ts
  - src/viewers/web/iso/camera/pointer.ts
  - src/viewers/web/iso/projection/project.ts
  - src/viewers/web/iso/painting/ground.ts
  - src/viewers/web/iso/painting/map.ts
  - src/viewers/web/iso/view-motion/presentation.ts
  - src/viewers/web/iso/view-motion/morph.ts
  - src/viewers/web/drawing/session.ts
  - src/viewers/web/drawing/hand.ts
  - src/viewers/web/drawing/name-tag.ts
  - src/viewers/web/drawing/gestures.ts
  - src/viewers/web/drawing/control.ts
  - src/viewers/web/chrome/shortcuts.ts
  - src/viewers/web/project/editor.ts
  - src/viewers/web/authoring.ts
  - src/viewers/web/drawing/pieces.ts
  - src/viewers/web/drawing/grouping.ts
  - src/viewers/web/draft/pane.ts
  - src/viewers/web/drawing/facts-form.ts
  - src/viewers/web/drawing/pane.ts
  - src/viewers/web/iso/camera/focus.ts
  - src/viewers/web/payload.ts
  - src/viewers/web/draft/list.ts
  - src/viewers/web/chrome/empty.ts
  - src/viewers/web/render.ts
  - src/viewers/web/drawing/keys.ts
  - src/viewers/web/iso/camera/camera.ts
  - test-bun/web-map-pointer.test.ts
  - src/viewers/web/page.ts
  - src/viewers/web/iso/painting/style.ts
  - src/viewers/web/chrome/shell.ts
  - src/viewers/web/atoms/floating-bar.ts
  - src/viewers/web/tags/tag-focus.ts
  - src/viewers/web/iso/camera/session.ts
  - docs/viewers/web/index.md
  - docs/index.md
  - groma/actors/developer.md
  - groma/groups/browser-map-architecture-panels.md
  - groma/systems/groma-md/containers/browser-map/components/map-camera.md
  - groma/systems/groma-md/containers/browser-map/components/shared-controls.md
  - groma/systems/groma-md/containers/cli/components/drafts.md
  - groma/systems/groma-md/containers/cli/components/map-placement.md
  - groma/systems/groma-md/containers/browser-map/components/draft-drawing.md
  - src/naming.ts
  - src/viewers/web/atoms/text.ts
  - test-bun/web-drawing.test.ts
  - src/sheet/route/graph.ts
  - test-bun/sheet-route.test.ts
  - src/viewers/web/drawing/ground.ts
priority: medium
type: feature
ordinal: 796000
workflow_history:
  - at: '2026-12-24T22:49:08Z'
    status: To Do
  - at: '2026-12-25T20:07:05Z'
    from: To Do
    status: In Progress
  - at: '2026-12-26T01:37:52Z'
    checked: {ac: [1, 2, 3, 4, 5, 6], dod: [1, 2, 3, 4]}
  - at: '2026-12-26T01:37:58Z'
    from: In Progress
    status: Done
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Planning by typing a page suits agents. A person who thinks about architecture wants to put a component where it belongs, name it and connect it, the way they would on a whiteboard, and end up with the same page. The drawing tools of September were never finished and followed the opposite rule: Groma chose every position.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 A drawing bar offers person, external system, system, container, component and a connection arrow. It opens on hover with the name under each icon, always shows the names on touch, and each tool has a key.
- [x] #2 A chosen part hangs at the pointer, shows which surface it would stand on, lands where the person puts it and is named in place.
- [x] #3 A part stays where it was put after reloading and after a scan. Its place is stored in the draft page.
- [x] #4 Drawn parts can be connected, moved, renamed, described and removed, and every step can be undone until Save.
- [x] #5 Everything drawn until Save becomes one draft page with a name. Cancel changes nothing.
- [x] #6 An existing draft can be opened for drawing. Saving a changed plan takes its approval back.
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
Where it belongs. OKF: a drawn draft is the page that `groma draft` stores today, and only `groma.places` is filled in addition. It is presentation, so an ordinary Markdown reader loses nothing without it. C4: the bar offers the kinds the page already knows (person, external system, system, container, component) and a relationship. Drawing adds no concept and no level. Groma interprets the places, and `src/sheet/drafts/` owns their meaning.

1. A part stays where it was put (`src/sheet/drafts/`). Laying a map again with the places it recorded moved drafted parts in 173 of 420 random steps, because every later part pushed the earlier ones again. New rule: a part with a place stands exactly there. Whatever is in its way moves aside, together with everything of its kind beyond one line. Parts without a place are inserted as before and never push a placed one. A place counts from the corner of what the part stands in, so a group has a place too and its members count from the group. The island that all people share, and the one of all external systems, has a place under its key as long as only drafts put parts on it. The parts that several drafts placed are laid together, so the order of their pages decides nothing. `settledPlaces` reads the places of a draft from a map, and the map can make room for the one part that was just put down. The layout sorts names in one fixed order, so every browser lays the map like the server does.
2. Editing steps without a screen (`src/drafts/edit.ts`): add, change, move, connect, change a connection, remove. Each takes a draft and returns another one, so undo is a list of drafts. Removing a part removes what stands on it, its connections, its places and the flows through it, so the page can always be stored. While drawing, new parts have internal ids.
3. Save (`storeDrawing` in `src/drafts/store.ts`, POST /draw). The browser sends the draft as data. The server gives the new parts ids from their names (`src/drafts/drawn.ts`), checks that the existing parts still exist, writes the page, reads it back with the checks that `groma draft` uses and stores it. It refuses when the stored plan changed since the drawing began, and when another draft has the same name. A part that was built meanwhile is built in the drawing too. A changed plan takes the approval back, a moved part does not: that rule exists.
4. Web map (`src/viewers/web/drawing/`). `control.ts` begins and ends a drawing and connects its parts; it is the only thing the page talks to. `session.ts` keeps the versions of the draft and lays the map for each. `tools.ts` and `keys.ts` say which tools there are. `bar.ts` holds them with undo, redo, the name, Cancel and Save, and `bar-names.ts` opens it with names on hover. `gestures.ts` puts down, connects and picks up. `ground.ts` tells what a part would stand on and which surfaces are missing below it, `hand.ts` holds the part at the pointer, and `pieces.ts` cuts it out of the map. `name-tag.ts` asks for a name in place. `pane.ts` and `facts-form.ts` hold the fields of the selected part, connection or draft, and `grouping.ts` puts a component into a group. The browser lays the map after each step with the functions the server uses, so the map on screen is the map that Save stores.
5. Entries: Draw beside Drafts in the toolbar (draws in the open draft, or in a new one), New draft in the Drafts menu, Draw on the card of an empty project. Only on the current revision of a writable map of one project. Combined maps get no Draw.
6. Router (`src/sheet/route/graph.ts`): a port whose track meets no line it can turn onto is joined to the lines around it. Groma's own arrangement never put a person or an external system where that happens; a person does.
7. Docs: a section on drawing, the write rule and the table of writes in `docs/viewers/web/index.md`, places in `docs/component-markdown.md`, one sentence in `docs/agent-instructions/draft.md`, keys under Help.

Tests (rule, wrong result, gap):
- Places (criterion 3): after a part is put down, renamed or moved in a crowded map, laying the map again with its places gives the same map. Wrong result: parts drift with every load. Today's test lays a page once and never records places.
- Placed parts and Groma's own placing (criterion 3): a part without a place never moves one that has a place. Wrong result: an agent adds a part and the drawing shifts. Not covered.
- Editing steps (criteria 4 and 6): a removed part leaves nothing that names it, and the page can be stored. Wrong result: Save is refused after a deletion. No code does this today.
- Saving (criteria 3, 5 and 6): ids come from the names, places are on the page, a changed plan loses the approval and a moved part keeps it, a page that changed meanwhile is not overwritten, a taken name does not replace the other draft. The store tests cover pages that an agent writes, not a draft sent as data.
- Pointer (criterion 4): a press on a drafted part moves it while drawing and pans the map otherwise. The pointer tests know no tool.
- Order of drafts (criterion 3): parts that people placed stand in the same places in whichever order the pages of their drafts come. Wrong result: Save moves the map, because the new page sorts elsewhere than the drawing did. The other tests lay one draft.
- Router (criterion 2): a part gets its routes wherever a person puts it. Wrong result: a person or an external system cannot be put down, because no route can leave it. The router tests know only maps that Groma arranged.
- Hand (criterion 2): a part stands on what is below the pointer and brings the surfaces that are missing there, and a new group surrounds the component that founds it. Wrong result: a component lands without a container, so Save is refused. No test cut a part out of a map.

Checks: the random drawing script on the sample maps, Chrome against Bun in five languages, a walk on the live map in both themes, on touch and with reduced motion, `bun run check`, codehygiene.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Corrections found on the way:
- Laying a map again with recorded places moved drafted parts in 173 of 420 random steps. A placed part now stands exactly where its page says (`src/sheet/drafts/settle.ts`, `insert.ts`).
- Two drafts with places depended on the order of their pages, so Save could move the map (13 of 60 random drawings). All placed parts are now laid together (`src/sheet/drafts/layer.ts`).
- On some maps a person or an external system could not be put down, because the router found no way out of it. Two gaps in `src/sheet/route/graph.ts` are closed. Maps without drafts keep every route.
- A draft that only connects two existing parts rearranged the whole map. It no longer does.

Verification:
- `bun run check` in parts: lint without findings in changed files, types, 26 Node tests and 915 Bun tests. The 48 compiler and packaging test files run on GitHub.
- The two regression tests for the order of drafts and for the router fail on the code before their fixes.
- Criteria 1, 2, 4: driven in Chrome in both themes, with the keyboard, by touch at phone size and with reduced motion; steps, kinds and keyboard also in WebKit.
- Criterion 3: a drawn part kept its place after reloading, and after a scan that added a component and rearranged the existing ones.
- Criterion 5: Save stores one page, and Cancel leaves the map and the project as they were.
- Criterion 6: a moved part keeps the approval, a changed plan loses it, and a page that changed meanwhile is not overwritten.

Not checked: Firefox and a real phone.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
A person can draw a draft on the web map. The bar offers person, external system, system, container, component and Connect, with undo, redo, a name, Cancel and Save. A part hangs at the pointer, lights the surface that would take it, lands there and gets its name in place. Save stores everything as one draft page.

- Drawing lives in `src/viewers/web/drawing/`, the editing steps without a screen in `src/drafts/edit.ts`, and Save in `storeDrawing` (`src/drafts/store.ts`).
- A part with a place stands exactly there and others give way (`src/sheet/drafts/`). A group has a place too, and its parts count theirs from the group.
- The browser lays the map after each step with the functions the server uses, so Save moves nothing.

Limit: the map and its routes are laid again after every step. That takes about 0.1 s on Groma's own map and 0.6 s on Backlog.md's. Flows, icons, colors and tags cannot be drawn.
<!-- SECTION:FINAL_SUMMARY:END -->
