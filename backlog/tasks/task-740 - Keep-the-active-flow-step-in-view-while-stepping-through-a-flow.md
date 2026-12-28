---
id: TASK-740
title: Keep the active flow step in view while stepping through a flow
status: Done
assignee:
  - '@claude'
created_date: '2026-12-15T22:31:53Z'
updated_date: '2026-12-16T02:34:46Z'
field_updated_at:
  status: '2026-12-16T02:34:46.358Z'
  assignee: '2026-12-16T02:11:23.728Z'
  content: '2026-12-16T02:34:46.358Z'
labels: []
dependencies: []
references:
  - web-flow-reader
modified_files:
  - src/viewers/web/flow/reader.ts
type: bug
ordinal: 773000
workflow_history:
  - at: '2026-12-15T22:31:53Z'
    status: To Do
  - at: '2026-12-16T02:11:23Z'
    from: To Do
    status: In Progress
  - at: '2026-12-16T02:34:46Z'
    from: In Progress
    status: Done
    checked: {ac: [1, 2, 3, 4, 5], dod: [1, 2, 3, 4]}
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
On a short window, a person walking a flow with Next sees the map frame each step. Meanwhile the highlighted step slides below the bottom of the details pane, and they must scroll by hand to read it. Other lists on the map already follow their selection. This happens on the standalone map and inside Backlog's architecture page.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Stepping with Next, Previous or a step's own button keeps the active step visible in the step list at 1024 by 768.
- [x] #2 A step that is already visible does not move the list.
- [x] #3 A repaint that does not change the step leaves the pane where the person scrolled it.
- [x] #4 Inside Backlog's architecture page the step list follows the same way, and Backlog's page does not move.
- [x] #5 Each step's camera framing and the place of flows in the hierarchy are unchanged.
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
1. flow/reader.ts: followActiveStep remembers the flow and step the reader painted last and, only when the step of the same flow changed, brings the active row into view with scrollIntoView({ block: 'nearest' }), the call the hierarchy uses for its selected row. paintFlowDetails calls it last, after the Edit entry that moves the steps down. A repaint of the same step (world update, tag toggle) leaves the pane where the person scrolled it. A different flow is a new selection, and the shell already starts that pane at the top, so it does not scroll. nearest leaves an already visible step alone.
2. Stay out of render.ts (500 lines, and TASK-743 changes it): the state lives in reader.ts, the only owner of the step list.
3. Tests: the rule is the task's criteria #1 to #3 (a reproduced failure: steps 6 to 8 below the pane at 1024x768). Whether a row is visible depends on browser layout, and Groma has no DOM harness for the web viewer (test-bun/web-* test pure state; no happy-dom or jsdom). followActiveStep scores cognitive 2. Zero new tests; verify live in the browser before and after.
4. Verify live at 1024x768 on a scratch copy of the Orbit playground, flow "Complete a storefront purchase": Next through all steps, Previous back, a step button, a step already visible, a repaint after scrolling by hand, and the camera zoom per step before and after. Then inside a scratch Backlog browser (batch backlog-bin with GROMA_BIN on this worktree): the same stepping, with the scroll offsets of Backlog's window and of every element in its document recorded at each step.
5. bun run check at the end, codehygiene on the changed lines.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Approach: followActiveStep in flow/reader.ts remembers the flow and step the reader painted last (paintedStep). When the active step of the same flow changes, it calls scrollIntoView({ block: 'nearest' }) on the active row, the call the hierarchy uses for its selected row. paintFlowDetails calls it last, after the Edit entry, because that entry is prepended to the pane body and moves the steps down. A repaint of the same step does not scroll, and neither does a different flow: that is a new selection, and shell.paint already starts that pane at the top. render.ts is unchanged.

Correction: the first version kept these three lines inline in paintFlowDetails; codehygiene flagged them as a structural clone, so they became the named function followActiveStep (cognitive 2). The live checks below were run again on the final code with the same results.

Before the change (standalone groma web from this worktree on a scratch copy of the Orbit playground, 1024x768, flow complete-a-storefront-purchase, Next from no step): steps 1 to 5 visible; steps 6, 7 and 8 below the pane (row tops 730, 816, 920; pane bottom 756); #details.scrollTop stayed 0.

After the change, same setup:
- AC #1: Next 1 to 8 keeps every step visible (pane scrolls 55, 159, 222 at steps 6, 7, 8). Previous 8 to 1 keeps every step visible. With the pane scrolled to the top, step 8's own button scrolls it to 222 and step 8 shows (row 698-755, pane 74-756).
- AC #2: Previous from 8 down to 1 leaves scrollTop at 222 (all those steps already visible). Step 6's own button while visible leaves it at 222.
- AC #3: at step 6, pane scrolled by hand to 0 (step 6 hidden) and then to 100. Each time an edit of the flow's description in the scratch copy repainted the pane live (the new text shows); scrollTop stayed 0, then 100.
- AC #4: Backlog browser (batch backlog-bin, GROMA_BIN running this worktree) on the same scratch copy, /architecture at 1024x768, flow opened with a gromaView message. Next 1 to 8 keeps every step visible (scrollTop 73, 177, 240 at steps 6 to 8); Previous keeps them visible without moving. At every step Backlog's window scroll stayed 0,0, no element in Backlog's document had a scroll offset, and the iframe rect stayed x241 y9 774x750. Backlog's document has no scrollable element at all. The map document's own body and html offsets stayed 0. A gromaView message to step 8 of the open flow also follows (scrollTop 240). Opening the same flow at step 7 while the details pane was closed did not shift the map or Backlog's page during the pane's slide-in.
- AC #5: camera zoom per step, Next 1 to 8, 1200 ms per step: before 847, 491, 450, 922, 619, 321, 1005, 553 percent; after the same values. Flows still sit under the Shopper actor in the hierarchy's Actors section, standalone and embedded. The change does not touch camera or hierarchy code.

Not covered, by design of the existing shell: a flow opened at a step (a URL with step=, or a gromaView message that changes the selection) still shows its pane from the top, because shell.paint resets the pane on every new selection after the reader paints. The criteria name stepping only.

Tests: none added. The behaviour depends on browser layout and Groma has no DOM harness for the web viewer; followActiveStep scores cognitive 2. The live checks above are the evidence. Checks: bun run check passed (Biome: 2 existing warnings and 2 infos in files this task does not touch; types; 29 Node tests; 1016 Bun tests pass, 67 skip, 0 fail); codehygiene reports no finding in src/viewers/web/flow/reader.ts. Scan after the change: created 0, no groma/ file changed. Docs: docs/viewers/web/index.md does not describe stepping or the pane's scroll position, so nothing there went stale.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
While a person steps through a flow, the step list in the details pane now follows the active step. followActiveStep in src/viewers/web/flow/reader.ts brings the active step into view with scrollIntoView({ block: 'nearest' }), the call the hierarchy uses for its selected row, but only when the step of the same flow changed since the last paint. So a step already visible stays put, and a live repaint leaves the pane where the person scrolled it. Verified live at 1024x768 on a scratch Orbit copy: before the change steps 6 to 8 sat below the pane; now Next, Previous and a step's own button keep every step visible, the camera zoom per step is unchanged (847, 491, 450, 922, 619, 321, 1005, 553 percent), and inside Backlog's architecture page the list follows while Backlog's window, its elements and the iframe never move. bun run check passed. Not covered: a flow opened at a step (URL step= or a selection change) still shows its pane from the top, the shell's existing rule for a new selection.
<!-- SECTION:FINAL_SUMMARY:END -->
