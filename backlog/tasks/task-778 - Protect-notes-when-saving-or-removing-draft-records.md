---
id: TASK-778
title: Protect notes when saving or removing draft records
status: Done
assignee:
  - '@codex'
created_date: '2026-12-26T18:39:55Z'
updated_date: '2026-12-26T18:51:46Z'
field_updated_at:
  content: '2026-12-26T18:51:46.291Z'
  status: '2026-12-26T18:51:46.291Z'
labels: []
dependencies: []
references:
  - src/drafts/store.ts
  - src/drafts/upgrade.ts
  - src/drafts/accept.ts
modified_files:
  - src/architecture-reader.ts
  - src/drafts/accept.ts
  - src/drafts/store.ts
  - src/drafts/upgrade-superproject.ts
  - src/drafts/upgrade.ts
  - src/groma-filesystem.ts
  - src/supergraph.ts
  - test-bun/draft-upgrade.test.ts
type: bug
ordinal: 803000
workflow_history:
  - at: '2026-12-26T18:39:56Z'
    status: In Progress
  - at: '2026-12-26T18:51:46Z'
    from: In Progress
    status: Done
    checked: {ac: [1, 2, 3], dod: [1, 2, 3, 4]}
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
An ordinary Markdown note at a draft or external record path can be replaced or deleted. A rejected page can also convert a project before validation finishes.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Creating or removing a draft and accepting a planned part preserve unrelated Markdown even at the expected destination.
- [x] #2 A rejected draft leaves all existing architecture Markdown intact including on the first write to a 1.0.0 project.
- [x] #3 Valid writes still update recognized drafts and complete any required conversion.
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
The Markdown contract leaves ordinary notes alone. The audit reproduced lost files during create, remove, accept and conversion. Extend the existing isolated draft and upgrade tests with occupied paths and compare all files after rejection. Check destinations against the records read from disk and validate the page before saving converted records. Run the existing full check.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
All four new cases failed before the change. The seven upgrade tests now pass, including the first accepted write after a rejected draft. bun run check passed with 1,098 Bun tests passing, 68 skipped and no failures. Code hygiene found no remaining warnings on the changed lines.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
A draft can replace only an existing draft page. Removal and acceptance leave unrelated Markdown alone, and draft validation precedes conversion of old records.
<!-- SECTION:FINAL_SUMMARY:END -->
