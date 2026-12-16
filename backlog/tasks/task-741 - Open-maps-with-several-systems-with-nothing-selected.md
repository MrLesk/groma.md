---
id: TASK-741
title: Open maps with several systems with nothing selected
status: Done
assignee:
  - '@claude'
created_date: '2026-12-15T22:31:54Z'
updated_date: '2026-12-16T00:28:27Z'
field_updated_at:
  status: '2026-12-16T00:28:27.142Z'
  assignee: '2026-12-16T00:21:40.434Z'
  content: '2026-12-16T00:28:27.142Z'
labels: []
dependencies: []
references:
  - browser-session
modified_files:
  - src/viewers/web/selection.ts
  - src/viewers/web/render.ts
  - docs/viewers/web/index.md
type: bug
ordinal: 774000
workflow_history:
  - at: '2026-12-15T22:31:55Z'
    status: To Do
  - at: '2026-12-16T00:21:40Z'
    from: To Do
    status: In Progress
  - at: '2026-12-16T00:28:27Z'
    from: In Progress
    status: Done
    checked: {ac: [1, 2, 3, 4, 5], dod: [1, 2, 3, 4]}
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
A combined workspace map opens with the alphabetically first project's system selected and its details open. On the Orbit root that is Analytics Pipeline, also inside Backlog's architecture page. Nothing makes that system the right place to start, and the address gains a ?system= the person never chose. A single repository with several systems has the same arbitrary start. A repository with one system still opens on it.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 A desktop map with more than one internal system opens on the whole map, with nothing selected and no details panel, when its address names no selection.
- [x] #2 A desktop map with exactly one internal system still opens with that system selected.
- [x] #3 An address that names a selection, a revision view, and widths under 900 px behave as before.
- [x] #4 The same holds for the map inside Backlog's architecture page.
- [x] #5 The web viewer documentation says what a desktop map opens on.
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
1. The starting selection is decided once, at web startup in src/viewers/web/render.ts (line 94), which both the standalone map and the map embedded in Backlog run. Its system choice lives in src/viewers/web/selection.ts. Replace primarySystem (first internal system by id) with initialSystem, which returns the map's only internal system and nothing when the map has several. The narrow-width, revision and named-selection conditions at the call site stay as they are.
2. docs/viewers/web/index.md, Layout and panels: say what a desktop map opens on.
3. Tests: the rule is a function with a cognitive score of at most 5 and no regular expression, and the startup in render.ts has no DOM harness, so no new automated test (AGENTS.md test rule). Verify by hand in a browser at 1440x900 and 820 px: playground copy (Orbit root, commerce superproject, a leaf project with one system, a ?system= link, a revision view), the four-system test/fixtures/large-world, and the Backlog architecture page with the embedded map.
4. bun run check, codehygiene on the changed lines, one commit.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Cause: primarySystem (TASK-221, kept by TASK-414) picked the first internal system by id, which made sense while a map had one own system. Combined maps (TASK-691) made it pick one of several projects.

The rule is now initialSystem in src/viewers/web/selection.ts, called once at startup in src/viewers/web/render.ts. The map embedded in Backlog runs the same startup (Backlog's iframe address is ?embed=backlog&theme=... plus an element only when a link names one), so there is no second decision in the embed path. A gromaView message from Backlog (openView) never applied the default and is unchanged. The terminal viewer keeps its own cursor default (navigation.ts defaultSelection); it is out of this web-only scope.

No automated test: initialSystem has cognitive score 1 (cccc) and no regular expression, and render.ts startup has no DOM harness.

Hand checks with this worktree's CLI (groma web --no-scan) on a scratch copy of the Orbit playground, at 1440x900 unless stated:
- Orbit root (5 internal systems): address stays ?view=iso&hide=, body.details-hidden, details empty, whole map fitted.
- /projects/commerce/ (2 systems): same, nothing selected.
- /projects/storefront-web/ (1 system): opens on ?system=storefront-web with its details.
- Standalone analytics-pipeline project (1 system): opens on ?system=analytics-pipeline with its details.
- ?system=checkout-api::checkout-api on the root: Checkout API selected with details.
- ?revision=<full sha> on the one-system leaf: nothing selected, as before.
- 820 px on storefront-web: nothing selected, hierarchy collapsed, as before.
- test/fixtures/large-world copy (4 systems in one repository): nothing selected, whole map.
- Backlog browser (scratch backlog-bin 1.57.4 build with GROMA_BIN pointing at this worktree): /architecture opens the workspace map with nothing selected and no system= in the frame address; /projects/commerce/architecture the same; /projects/storefront-web/architecture opens on Storefront Web; /architecture?system=checkout-api::checkout-api opens on Checkout API; at an 842 px frame storefront-web opens with nothing selected, as before.

bun run check passed (biome lint, scrollbar lint, typecheck, node tests, 1078 viewer tests, 0 fail). codehygiene: no finding on the changed lines.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
A desktop map now opens on its system only when it has exactly one internal system. A map with several, such as the Orbit combined map or a repository with several systems, opens on the whole map with nothing selected, no details panel and no ?system= in its address. The rule is initialSystem in src/viewers/web/selection.ts, used once at web startup (render.ts), which the map embedded in Backlog shares. Named selections, revision views and widths under 900 px are unchanged. The web viewer docs (Layout and panels) say what a map opens on. Verified by hand on the standalone and Backlog-embedded maps (see notes); bun run check passes. The terminal viewer's cursor default is unchanged.
<!-- SECTION:FINAL_SUMMARY:END -->
