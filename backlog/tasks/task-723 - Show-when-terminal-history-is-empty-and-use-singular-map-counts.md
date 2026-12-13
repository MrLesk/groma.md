---
id: TASK-723
title: Show when terminal history is empty and use singular map counts
status: Done
assignee:
  - '@codex'
created_date: '2026-12-13T23:43:36Z'
updated_date: '2026-12-13T23:52:12Z'
field_updated_at:
  status: '2026-12-13T23:52:12.387Z'
  content: '2026-12-13T23:52:12.387Z'
labels: []
dependencies: []
references:
  - tui-panels
  - src/viewers/tui/panes/hierarchy.ts
  - src/viewers/tui/panes/view.ts
modified_files:
  - src/viewers/tui/panes/hierarchy.ts
  - src/viewers/tui/panes/view.ts
type: bug
ordinal: 756000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The Orbit architecture in a terminal says 1 flows. Its History panel can have no entries but still offers an Open action and no explanation.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Show one flow, component, element or task in the singular. Keep other counts correct.
- [x] #2 On an empty history screen, say that there are no Groma revisions and show only actions that work there. Preserve the list, navigation and revision opening when history is available.
- [x] #3 Inspect both history states and the map in a terminal and check the existing tests.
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
1. Compare Orbit with Groma's own project in the terminal and inspect how the history rows and help bar are built.
2. Count the map items consistently and show an explicit empty history with valid commands.
3. Check both cases in a terminal. Run focused navigation tests and the repository checks.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Verified the two terminal projects directly. Orbit Cloud shows 1 flow and 29 elements. Its History panel says No Groma revisions and offers Close. Both h and Escape return to the map. The original footer also offered Help while history consumed the key, plus Scanners without an available scanner session. The hints now respect those conditions. On Groma’s own project the heading says 7 flows, the history list accepts Down / Enter to open a069a1d7, and Shift+S opens the scanner settings. All 22 focused tests passed. The full check passed with 29 Node and 999 Bun tests, 67 skipped. Code Hygiene reported no findings.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Name an empty revision list, offer only available shortcuts, and use the singular for one item in terminal map counts.
<!-- SECTION:FINAL_SUMMARY:END -->
