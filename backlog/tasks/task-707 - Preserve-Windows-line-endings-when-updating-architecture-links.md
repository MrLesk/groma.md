---
id: TASK-707
title: Preserve Windows line endings when updating architecture links
status: Done
assignee:
  - '@codex'
created_date: '2026-12-12T00:31:18Z'
updated_date: '2026-12-12T00:35:54Z'
labels: []
dependencies: []
references:
  - src/element-links.ts
modified_files:
  - test-bun/element-links.test.ts
  - src/element-links.ts
type: bug
ordinal: 741000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
On Windows, editing the shopper title reports unrelated records as changed. The link updater normalizes every record to LF even when none of its links point to the edited element. This fails the Windows CI job.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Retitling a linked element only rewrites records that need an update, including on a CRLF checkout.
- [x] #2 Linked flow steps still show the updated title and keep their original line endings.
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
1. Reproduce the Windows failure in the existing element edit flow with a CRLF checkout. The current fixture only exercises this case on Windows. Set a linked and an unlinked record to CRLF in the test.
2. Preserve each line ending during link substitution, while keeping section and fence recognition intact. Run the focused regression, the checkout reproduction and repository checks.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Reproduced the Windows job locally with CRLF files and saw the edit report unrelated records. Both the extended edit test and the converted fixture passed after the fix. Reviewed the link and section handling. The public edit contract is unchanged. bun run check passed with 29 Node and 994 Bun tests, 67 skipped. Code Hygiene found no changed lines to address.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Kept the original line endings while updating Markdown links. Verified that a linked flow changes and unrelated records stay untouched on a Windows checkout.
<!-- SECTION:FINAL_SUMMARY:END -->
