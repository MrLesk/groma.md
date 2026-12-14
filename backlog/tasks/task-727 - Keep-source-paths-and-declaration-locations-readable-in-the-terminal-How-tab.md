---
id: TASK-727
title: Keep source paths and declaration locations readable in the terminal How tab
status: Done
assignee:
  - '@codex'
created_date: '2026-12-14T02:02:39Z'
updated_date: '2026-12-14T02:15:41Z'
field_updated_at:
  status: '2026-12-14T02:15:41.216Z'
  content: '2026-12-14T02:15:41.216Z'
labels: []
dependencies: []
references:
  - tui-panels
  - src/viewers/tui/panes/details.ts
  - test-bun/tui-source.test.ts
modified_files:
  - test-bun/tui-source.test.ts
  - src/viewers/tui/panes/details.ts
  - src/viewers/tui/panes/text.ts
  - src/viewers/tui/panes/screen.ts
  - src/viewers/tui/panes/hierarchy.ts
type: bug
ordinal: 760000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
In the terminal, the C4 visibility filters component in Groma’s own project shows src/viewers/web/chrome/c4-fi instead of the full file. Each function loses its line number. The default details panel clips each outline entry to one row.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Show complete file paths, file line counts, declaration and member names, and their source locations at the standard details width. Keep short entries compact.
- [x] #2 Keep one keyboard stop per selectable declaration or member. Opening it still goes to its exact source line and Escape returns to the same selection.
- [x] #3 Verify this through the terminal viewer, run the focused regression and run the repository checks.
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
1. Reproduce in Groma’s terminal How view. The existing source navigation test checks Enter and Escape on a short path, but would pass with the path and line numbers clipped. Extend that flow to render a longer file and type with a member, check the text fits the real pane and verify that the highlighted item opens the matching line.
2. Wrap outline names and locations inside the existing pane. Keep each action tied to one symbol and calculate its cursor position from the rendered rows.
3. Review the changed terminal at normal width, including opening source and returning, and run source navigation tests, bun run check and Code Hygiene.

4. In a long outline at the bottom of the terminal, keep the selected method and its source location in view together. Check the visible rows in the source test and repeat the keyboard checks at a 24-row height and on a large terminal.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
The initial fix restored full names and locations. On Groma’s Terminal panels component at 112 by 24, scrolling still stopped with onMapResize() visible at the bottom and its source line below the pane. The existing test checked every rendered row but did not check which ones were visible.

The extended source test initially failed with a path wider than the 28-column content area. A second check caught a split filename, and a third failed when the selected method extended below the visible lines. The outline now uses the same symbol order as keyboard navigation, wraps code at directory boundaries and keeps the selected name and its location together. Removed the repeated symbol index scans and the hierarchy-only helper that computed scroll for all panes.
In the terminal on Groma’s own project at 138 × 38, C4 visibility filters shows the complete path, 99 lines and all four locations. Enter on filterC4Scene opens line 23. At 112 × 24 with both side panes open, onMapResize and line 56 remain visible at the bottom. Enter opens screen.ts at line 56, Escape restores the selection and scroll, and resizing to 200 × 60 retains it.
26 focused tests passed. bun run check passed with 29 Node tests, 1,000 Bun tests, 67 skipped and no failures. No lint issues on the five files. Code Hygiene found no issues on changed lines. This restores the existing terminal reader and does not change public commands or file formats.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
The How tab now shows full file paths, line counts and declaration locations. One Down press moves to the next declaration or member even when its text wraps. The source navigation regression and checks in a live terminal cover opening the exact line and returning to the same selection.
<!-- SECTION:FINAL_SUMMARY:END -->
