---
id: TASK-724
title: Fit the Groma launcher and its guides in an 80-column terminal
status: Done
assignee:
  - '@codex'
created_date: '2026-12-13T23:50:55Z'
updated_date: '2026-12-13T23:58:24Z'
field_updated_at:
  status: '2026-12-13T23:58:24.763Z'
  content: '2026-12-13T23:58:24.763Z'
labels: []
dependencies: []
references:
  - welcome-screen
  - src/welcome/view.ts
  - src/welcome/model.ts
modified_files:
  - test-bun/terminal-lifecycle.test.ts
  - src/welcome/model.ts
  - src/welcome/view.ts
type: bug
ordinal: 757000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
At 80 × 24 a long checkout path sets the width of the whole welcome screen. The project state and table border fall off the right side, the last command runs off the bottom and the keyboard hints are hidden.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The launcher shows the project, status, five actions, complete borders and keyboard hints at 80 × 24. A long path must not force a wider screen.
- [x] #2 The same space works in Advanced commands, instructions and Plugins. Keep the wide welcome design and use the new size after resize.
- [x] #3 Exercise both sizes with the Groma project and run the relevant checks.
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
1. Reproduce in Groma’s own project with a long folder. Follow the shared shell and the keyboard controls for its nested pages.
2. Bound the table by the available columns, keep the end of long paths and use a compact header on short terminals. Preserve the existing full header where there is room.
3. Check commands, guides and plugin settings at 80 × 24 and on resize. Run focused and repository checks.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
The 160 × 40 to 80 × 24 test first lost the project status. The shared welcome frame now fits the available width on every paint. It keeps whole trailing folder segments when it can. At short heights a one-line heading makes room for every command and the footer. The regular header returns on resize.
Exercised the launcher, Advanced commands, instructions and Plugins in a copy of Groma’s own project at 80 × 24, then checked the full 150 × 40 view and a second resize to 80 × 24. Verified all five rows, status, complete borders and shortcuts in the rendered terminals. Four focused lifecycle tests passed. bun run check passed with 29 Node tests and 1,000 Bun tests, 67 skipped. Code Hygiene reported no findings in changed lines. CLI syntax and public behavior are unchanged.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
The terminal launcher keeps its project status, command list and shortcuts in view at 80 × 24. Long folders no longer size the entire page. Guides and Plugins share the same fitted header.
<!-- SECTION:FINAL_SUMMARY:END -->
