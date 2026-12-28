---
id: TASK-773
title: Show keys, marks and whole details in the terminal map
status: Done
assignee:
  - '@claude'
created_date: '2026-12-25T19:07:18Z'
updated_date: '2026-12-25T19:26:35Z'
field_updated_at:
  content: '2026-12-25T19:26:35.457Z'
  status: '2026-12-25T19:26:35.457Z'
labels: []
dependencies: []
references:
  - src/viewers/tui/panes/hints.ts
  - src/viewers/tui/panes/bands.ts
  - src/viewers/tui/panes/details.ts
  - src/viewers/tui/keys.ts
  - src/viewers/tui/map/drawing/marks.ts
  - src/viewers/tui/navigation-search.ts
modified_files:
  - src/viewers/tui/map/drawing/marks.ts
  - src/viewers/tui/map/drawing/names.ts
  - src/viewers/tui/keys.ts
  - src/viewers/tui/panes/details.ts
  - src/viewers/tui/panes/hints.ts
  - src/viewers/tui/panes/bands.ts
  - src/viewers/tui/navigation-details.ts
  - src/viewers/tui/navigation-search.ts
  - test-bun/navigation.test.ts
  - test-bun/panes.test.ts
  - test-bun/first-scan-curation.test.ts
  - docs/viewers/tui/index.md
  - docs/viewers/tui/interaction-spec.md
  - docs/product-model.md
  - src/viewers/tui/panes/screen.ts
type: enhancement
ordinal: 795000
workflow_history:
  - at: '2026-12-25T19:07:20Z'
    status: In Progress
  - at: '2026-12-25T19:26:35Z'
    from: In Progress
    status: Done
    checked: {ac: [1, 2, 3, 4, 5, 6, 7, 8, 9], dod: [1, 2, 3, 4]}
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
An independent review of the new terminal map (TASK-771) on 2026-12-25 also listed smaller faults, which were left out of that pull request. Alex then chose to fix them: "The smaller review findings, in a new pull request".

At 80 columns the key row drops the way out and keeps the scanners, and it never names Enter. The keys box explains no mark. The details end sentences in the middle of a word and hide half of the chosen row. A search without a match leaves the last match chosen, and Enter keeps it. A freshly scanned project does not say what to do next, although the browser and the CLI do.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 On the map the key row names Enter. At 80 columns it shows the keys that choose, open, zoom, search, open the details, list all keys and quit. A wider terminal adds the others in the order of their use, the scanners last.
- [x] #2 With nothing lit, the row about the scanners or the Backlog tasks starts with the key that opens them.
- [x] #3 The keys box explains every mark the map puts in front of a name or a title, and is shorter than before.
- [x] #4 The details cut off no name, description, technology, tag, child, task status or count: what does not fit in one line wraps.
- [x] #5 A relationship row starts with the name of the other element in both directions, and the row under the cursor is in view with all its lines.
- [x] #6 While a search has no match, the map and what is chosen are as they were before the search, and Enter does not end it.
- [x] #7 A first scan that nobody has curated says so below the map and names the next step in the words of the browser and the CLI. Only a scanner that needs attention comes before it.
- [x] #8 The terminal viewer guide describes all of this.
- [x] #9 The details always have a title. One that is too long for the frame ends with an ellipsis, and the rows around the map show the whole name.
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
Each part fixes one finding of the review that Alex accepted, in the module that already owns it:

1. Key row (`panes/hints.ts`). The map has one list of keys in the order of their use. A narrow terminal leaves out the last ones that do not fit, and `?` and `q` always stay. `+/-` is one hint, because the top row already shows the zooms. The scanners become an ordinary hint at the end of the list. In a search the keys stay whole and the name of the match takes what is left.
2. The row with nothing lit (`panes/bands.ts`). It tells about a scanner that needs attention, else a first scan, else other news of the scanners, else the tasks. The scanners and the tasks start with their key, as in the launcher.
3. Marks (`map/drawing/marks.ts`). A mark has its glyph and its meaning in one place. The map draws the glyph and the keys box lists both, so a new mark cannot miss its explanation. The meanings in `KEYS_BOX` get shorter, so the box with the marks is shorter than without them before.
4. Details (`panes/details.ts`). One helper sets a name beside its mark and wraps it; relationships, children and members use it. Technology and tags use the helper for prose. A relationship row starts with the name of the other element. The cursor of a relationship or flow counts all its lines, so the pane scrolls until they show. Up from the first row returns to the text above it, which was out of reach.
5. Search (`navigation-search.ts`). Without a match the view is the one from before the search, as Escape leaves it. Enter keeps a match and otherwise does nothing, so "no matches" stays readable.
6. Title of the details (`panes/screen.ts`). It is cut with an ellipsis to what the frame has room for.

OKF and C4: nothing stored changes. The first scan is recognised by the rule the browser and the CLI share (`empty-world.ts`).

Left as they are: a first scan still opens at the closest zoom that shows everything, and Close-up keeps the room between its cards, because every route runs there.

Tests (rule, wrong result, gap):
- Search without a match (AC 6). Wrong: the last match stays chosen, or Enter keeps it. The search test covers matches and Escape only.
- Details (AC 4 and 5). Wrong: a long name, technology, tag or child runs over the edge of the pane, the description of the row under the cursor stands below its edge, or the start of the text cannot be reached again. The test of the source outline covers the declarations of the How tab only.
- First scan (AC 7). Wrong: the terminal says nothing, says it on an old revision, or hides a scanner that needs attention. The test covers the browser and the CLI only.
- None for the key row, the marks, the keys box and the cut title: the functions written for them score 5 or less, and wording is not tested. They are checked in pictures at 80, 120 and 200 columns.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Found while checking the details on real maps: a name too long for the frame of the pane left it without any title, because the toolkit draws no title that does not fit. Criterion 9 was added for that.

Not taken from the review: opening a first scan at Components and packing Close-up tighter. The map keeps its rule to open at the closest zoom that shows everything, and every route runs between the cards of Close-up.

Known limit, as before: in an 80x24 terminal two of the 149 elements and groups of this project have more text above their relationships than Down can bring into view, up to six lines.

Verification on the final state, with the drafts work of main merged in:
- The parts of `bun run check`: Biome, the scrollbar lint, TypeScript, 31 Node tests and 1,070 Bun tests pass; 68 Bun tests skip because the scanner toolchain or the packaged build they need is not present here.
- One Bun test, the Swift part of `execution-evidence-native.test.ts`, ran into its limit of 60 s while other programs kept this Mac busy. Alone it passed, the whole file in 19 s, and it had passed in the run before the merge. This change does not touch it.
- Criteria 4 to 7 by the tests in the plan. Undoing any of fourteen parts of the change makes one of them fail.
- Criteria 1 to 3 and 9 in the running viewer with `tui-test`, at 60, 80, 100, 120, 160 and 200 columns, on this project, Backlog.md and a fresh scan of mise. The keys box has 38 rows with the marks and had 64 without them.
- Criterion 4 also by a script that set out the details of all 614 elements and groups and 692 tasks of these three projects at four widths: no line is wider than the pane.
- Criterion 8 by reading the guide against the viewer.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
The last row of the terminal map names Enter and keeps the most used keys at 80 columns. The keys box explains every mark of the map. The details wrap long names and lists, start each relationship with the name of the other element, and show the whole row under the cursor. A search without a match puts the map back as it was, and Enter no longer keeps an old match. A first scan that nobody has curated says so below the map and names the next step, as the browser and the CLI do.

The review's idea to open a first scan at Components was not taken. Not tried in a native terminal such as Ghostty or macOS Terminal.
<!-- SECTION:FINAL_SUMMARY:END -->
