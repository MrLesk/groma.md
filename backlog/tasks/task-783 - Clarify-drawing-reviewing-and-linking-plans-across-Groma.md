---
id: TASK-783
title: Clarify drawing, reviewing and linking plans across Groma
status: Done
assignee:
  - '@codex'
created_date: '2026-12-26T20:25:53Z'
updated_date: '2026-12-26T21:14:54Z'
field_updated_at:
  status: '2026-12-26T21:14:54.217Z'
  content: '2026-12-26T21:14:54.217Z'
labels: []
dependencies: []
references:
  - src/viewers/web/drawing/bar.ts
  - src/viewers/web/drawing/pane.ts
  - src/viewers/web/draft/tree.ts
  - src/viewers/web/organisms/commands.ts
  - src/init-command.ts
  - src/plain-overview.ts
  - src/viewers/tui/map/drawing/marks.ts
  - src/drafts/progress.ts
  - src/viewers/tui/panes/details.ts
  - src/viewers/web/iso/painting/buildings.ts
  - plugins/scanners/vue/src/index.ts
  - src/viewers/web/iso/painting/drafts.ts
  - src/viewers/web/iso/painting/map.ts
  - src/viewers/web/draft/focus.ts
  - test-bun/draft-tree.test.ts
modified_files:
  - src/viewers/web/organisms/record-rows.ts
  - src/viewers/web/organisms/relationship-card.ts
  - src/drafts/store.ts
  - src/viewers/web/draft/list.ts
  - src/viewers/web/atoms/write-form.ts
  - src/viewers/web/organisms/sidebar-row.ts
  - src/viewers/web/drawing/tools.ts
  - src/viewers/web/drawing/hand.ts
  - src/viewers/web/drawing/session.ts
  - src/viewers/web/organisms/write-view.ts
  - src/viewers/web/chrome/empty.ts
  - src/viewers/web/organisms/commands.ts
  - src/viewers/web/chrome/shell.ts
  - test-bun/first-scan-curation.test.ts
  - src/viewers/web/drawing/pane.ts
  - test-bun/plain-view.test.ts
  - src/viewers/web/draft/parts-tree.ts
  - src/viewers/tui/map/layout/parts.ts
  - src/viewers/web/revision/view.ts
  - src/viewers/web/draft/pane.ts
  - src/viewers/web/drawing/bar-names.ts
  - src/viewers/web/revision/control.ts
  - test-bun/work-source-selection.test.ts
  - src/viewers/tui/panes/hierarchy.ts
  - src/viewers/web/drawing/bar.ts
  - src/drafts/progress.ts
  - src/viewers/tui/map/drawing/marks.ts
  - src/viewers/web/drawing/facts-form.ts
  - src/write-commands.ts
  - src/viewers/tui/keys.ts
  - src/plain-overview.ts
  - src/viewers/tui/panes/details.ts
  - src/search.ts
  - src/viewers/web/draft/tree.ts
  - src/viewers/web/drawing/control.ts
  - src/groma-filesystem.ts
  - src/init-command-ui.ts
  - src/init-command.ts
  - src/plain-world.ts
  - src/viewers/tui/terminal-viewer.ts
  - src/viewers/tui/work/model.ts
  - src/viewers/tui/panes/view.ts
  - src/viewers/web/drawing/pieces.ts
  - src/viewers/web/drawing/gestures.ts
  - src/viewers/tui/panes/hints.ts
  - src/viewers/tui/plugin-settings.ts
  - test-bun/terminal-session.test.ts
  - src/authoring-conflict.ts
  - src/viewers/web/map-session.ts
  - src/viewers/web/data.ts
  - src/viewers/web/organisms/relationship-details.ts
  - src/viewers/tui/panes/bands.ts
  - src/viewers/web/render.ts
  - src/viewers/web/organisms/hierarchy.ts
  - docs/component-markdown.md
  - docs/product-model.md
  - docs/viewers/web/index.md
  - docs/viewers/tui/index.md
  - docs/agent-instructions/inspect.md
  - src/viewers/web/draft/focus.ts
  - src/viewers/web/iso/painting/drafts.ts
  - src/viewers/web/iso/painting/map.ts
  - test-bun/draft-tree.test.ts
ordinal: 806000
workflow_history:
  - at: '2026-12-26T20:25:54Z'
    status: In Progress
  - at: '2026-12-26T20:49:57Z'
    from: In Progress
    status: Done
    checked: {ac: [1, 2, 3, 4, 5], dod: [1, 2, 3, 4]}
  - at: '2026-12-26T20:54:13Z'
    from: Done
    status: In Progress
    unchecked: {dod: [1, 2, 3, 4]}
  - at: '2026-12-26T21:14:54Z'
    from: In Progress
    status: Done
    checked: {ac: [6, 7, 8], dod: [1, 2, 3, 4]}
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The post-release walkthrough found that developers could start the wrong draft, miss the impact of approval or deletion, lose unsaved work and mistake planned parts for scanned code. Reviewers also lost context in narrow maps and terminal panes.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Drawing identifies the current draft and tools, automatic parents, grouping and placement, connection targets, deletion scope, validation, unsaved work, reapproval and conflicts.
- [x] #2 Review and approval identify affected parts, purpose and effect. The draft tree supports keyboard expansion, duplicate names are distinguishable, narrow screens preserve navigation and exports identify a read-only snapshot.
- [x] #3 Setup explains the format upgrade before writing. Approval, progress, first-scan results and matching guidance distinguish plans from observed parts and linked code.
- [x] #4 Terminal users can find movement and pair controls, read marks, focused rows, task reasons and revision subjects, and act on scanner failures.
- [x] #5 Repeat the audited journeys and capture evidence of any remaining issues.
- [x] #6 A reviewer can identify each component at Fit on the 22-part Shipping operations draft without guessing which box is which.
- [x] #7 A 120-column terminal task preview gives enough of the reason to explain the task before showing file paths.
- [x] #8 Run all configured scanners, resolve the Vue failure and verify the four missing native workers in the test checkout. Repeat the checks with comparable before and after screenshots.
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
Use the existing editor, review forms, map and command views. Keep draft storage and explicit matches unchanged. Check the original scenarios with disposable projects and inspect the resulting screens.

C05–06 and AC3 require only observed components and containers in the first-scan summary, with draft progress still visible. Existing tests isolate the scan notice and a curated map. Extend plain-view coverage with one observed file and one same-named planned component inside a planned container. Check the observed count, exclusion of the planned container, draft visibility and distinct lookup results. Update the existing progress assertion for the code unit.

The audit and bundle contract require notice before init changes a 0.2 declaration. Existing index tests prove replacement and repeatability, but would miss writing before a user declines. Extend the interactive setup flow to decline and verify that the old index stays intact, then accept once and verify no repeat prompt.

T32 and T33 require the selected task reason before paths. Existing pane tests only check summary widths and the full record. Use a terminal session with a delayed first read to detect a stale reason after moving to another task and confirm it precedes the file. C41 requires a full focused subject before Enter. Extend the existing revision session with a long subject and check its final word before opening, which short subjects cannot detect.

Keep the editor on its existing undo history and shared approval form. Preview text changes before blur, return a conflict for a stale drawing, and let readers open and expand a part separately. Use the existing draft states and explicit acceptance command across the three views. Keep the saved OKF records and C4 boundaries unchanged.

Compare the three remaining issues against the previous screen captures.

- AC6. At Fit the 22 planned components lost their names. Draw upright names and lines to the exposed components of the open draft when the roofs are small. Reuse component selection for each name. The existing tree test only checks the pane. Exercise one small draft through selection, projection and Fit so missing names and wrong targets in Iso or 2D fail the test.
- AC7. At 120 × 36, one line hid the consequence of a task. Wrap the opening paragraph for up to eight lines before the paths. The old session test had a reason that fit on one line. Verify the consequence appears before the first path and the next paragraph stays in the full record.
- AC8. Install the complete locked workspace in the test checkout. Build the four native workers and compare scans with the same dependencies. Run a Vue component through the scanner and check the plugin list, terminal preview and draft in all three web views.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
The interactive setup regression initially completed after a decline. The first-scan regression initially counted two parts, listed a planned container and hid the draft. Both scenarios now pass. Updated the product model, web and terminal guides, inspection guide and bundle contract.

Walked the 47 original steps with disposable projects. Chrome checks included 1024 × 690 and 390 × 844, a 22-component draft with keyboard focus retained, duplicate Pay IDs, delete and undo, a two-tab save conflict and a read-only export. A second pass exposed the ambiguous relationship destination, a retry on stale input and delayed approval feedback. Retested the fixes, including an immediate warning while typing, one-step undo and approval retained after moving a part.

Used tui-test at 80 × 30, 120 × 36 and 200 × 60. Checked the four zoom levels, relationship and flow controls, source at line 24, task preview, history and plugin list. One scanned TypeScript file remained distinct from its planned component until explicit acceptance. Removing the completed draft kept its code. The local recheck report contains 76 distinct screenshots.

bun run check passed with 26 Node and 1,104 Bun tests passing, 68 skipped and five lint warnings outside the changed lines. Reviewed changed code with codehygiene and checked the diff. The isolated project scan created no new parts or tracked architecture changes. C#, Go, Java and Rust workers were unavailable and Vue failed during scanning. Saved architecture remained usable.

Repeated the review on Shipping operations at 1512 × 862. The first attempt lost names at Fit and in 2D. The new flow test also caught a label without a selection target. On the final build, all 22 names matched the list with no label overlap in the initial draft view and at Fit in Iso, 2D and Layers. Address check opened its own details. Returning to the draft restored the names and zooming in removed them. If a part has no exposed side in another layout, zoom and the list remain available.

The task session regression failed with a one-line reason and passed with the wrapped paragraph. In tui-test at 120 × 36, TASK-626 included the reason through the consequence for scanner installation. The files followed below it.

The original test copy shared only root node_modules. That caused Vue to import TypeScript 7.1.2 and fail at k.TrueKeyword. With bun install --frozen-lockfile the scanner used its own TypeScript 6.0.3. On the same App.vue it found confirmOrder on line 2 and returned no diagnostics. Built C# via scripts/package-csharp-scanner.ts and Go, Java and Rust via their plugin build scripts, with Rust 1.99.0. No scanner source changed.

All eight configured scanners appeared without Retry. Java had no matching project here, so the focused suite exercised Java fixtures too. All 54 focused scanner tests passed with the built workers. With the same scanner setup, the scan log was identical on a2e4dc72 and the updated code. Both refreshed 123 entries and created none. The 60 findings and one unresolved relationship remain unchanged. No tracked architecture files changed. The local comparison report contains seven pairs of screenshots, including the Vue input and result.

Final local check passed on macOS with 26 Node and 1,105 Bun tests passing, 68 skipped and five lint warnings outside these changes. The focused run enabled the native scanner tests, including the Rust scan time test that failed on Windows at a2e4dc72. Code Hygiene reported no remaining findings on the changed lines after the test readability edit. Checked the task criteria, viewer guides, component selection and task preview flow, and clean architecture diff.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Clarified drawing and approving a plan, linking code, setup and terminal navigation. The repeat walkthrough verified 22 selectable component names at Fit, the complete example task reason in the narrow pane and successful scanner startup with the full workspace dependencies and native workers. Vue read the sample component without diagnostics. The saved OKF records and C4 boundaries are unchanged.
<!-- SECTION:FINAL_SUMMARY:END -->
