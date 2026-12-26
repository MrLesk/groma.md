---
id: TASK-779
title: Verify embedded assets in the compiled map export
status: Done
assignee:
  - '@codex'
created_date: '2026-12-26T18:40:02Z'
updated_date: '2026-12-26T18:43:07Z'
field_updated_at:
  content: '2026-12-26T18:43:07.237Z'
  status: '2026-12-26T18:43:07.237Z'
labels: []
dependencies: []
references:
  - https://github.com/MrLesk/groma.md/pull/189
  - test-bun/compiled-scanner.test.ts
modified_files:
  - test-bun/compiled-scanner.test.ts
type: feature
ordinal: 803000
workflow_history:
  - at: '2026-12-26T18:40:03Z'
    status: In Progress
  - at: '2026-12-26T18:43:07Z'
    from: In Progress
    status: Done
    checked: {ac: [1], dod: [1, 2, 3, 4]}
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The compiled scanner test checks source ownership and a guide but misses files used only by the static map. Keep that coverage from the earlier native build trial on the current bytecode build.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The compiled CLI exports the embedded viewer script and a valid PNG cover from an isolated project outside the repository.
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
Use the existing compiled CLI fixture. Its guide check alone cannot catch a missing renderer or cover asset, as shown by the build trial in PR #189. Run export and inspect the resulting script and image, then run the repository checks.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Verified the compiled binary in an isolated project. The export ran outside the checkout and wrote the HTML, renderer and cover. The focused test, bun run check and code hygiene passed.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Kept the export check from the older build experiment in the compiled scanner smoke test.
<!-- SECTION:FINAL_SUMMARY:END -->
