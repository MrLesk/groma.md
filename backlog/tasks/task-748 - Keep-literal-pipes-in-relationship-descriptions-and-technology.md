---
id: TASK-748
title: Keep literal pipes in relationship descriptions and technology
status: Done
assignee:
  - '@codex'
created_date: '2026-12-16T20:29:03Z'
updated_date: '2026-12-16T20:32:57Z'
field_updated_at:
  content: '2026-12-16T20:32:57.631Z'
  status: '2026-12-16T20:32:57.631Z'
labels: []
dependencies: []
references:
  - src/relationship-storage.ts
  - https://github.com/MrLesk/groma.md/pull/246
modified_files:
  - test-bun/source-relationships.test.ts
  - src/relationship-storage.ts
priority: high
type: bug
ordinal: 781000
workflow_history:
  - at: '2026-12-16T20:29:03Z'
    status: In Progress
  - at: '2026-12-16T20:32:57Z'
    from: In Progress
    status: Done
    checked: {ac: [1, 2], dod: [1, 2, 3, 4]}
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
A vertical bar in an authored relationship splits an ordinary Markdown table row. A later edit can permanently discard part of the description or replace the technology with the wrong text.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Both fields read back as entered when they contain literal pipes.
- [x] #2 A rescan or a later edit preserves the other field without accumulating escapes.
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
Extend the derived-relationship edit and rescan test to check its actual text. Its existing authorship check misses shifted columns. Escape pipes when writing the source element’s Markdown table, retaining ordinary OKF records and C4 relationship ownership. Recheck a single-field CLI edit and the project checks.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
The rescan previously read the end of the description as the technology. All 28 relationship and editing tests passed after escaping the table separator. A compiled CLI round trip preserved both fields after separate edits. The full project check passed with 29 Node tests and 1,031 Bun tests. The suite skipped 67. The CLI build and readability review passed.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Relationship rows escape literal pipes in both text cells. A later edit no longer shifts or drops text. Previously discarded content cannot be reconstructed.
<!-- SECTION:FINAL_SUMMARY:END -->
