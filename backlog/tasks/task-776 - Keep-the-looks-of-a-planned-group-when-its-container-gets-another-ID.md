---
id: TASK-776
title: Keep the looks of a planned group when its container gets another ID
status: Done
assignee:
  - '@claude'
created_date: '2026-12-26T01:44:16Z'
updated_date: '2026-12-26T01:48:10Z'
field_updated_at:
  content: '2026-12-26T01:48:08.422Z'
  status: '2026-12-26T01:48:10.065Z'
labels: []
milestone: m-7
dependencies: []
references:
  - src/drafts/write-page.ts
  - src/drafts/new-parts.ts
modified_files:
  - test-bun/draft-pages.test.ts
  - src/drafts/write-page.ts
  - src/drafts/new-parts.ts
  - docs/component-markdown.md
  - docs/agent-instructions/draft.md
type: bug
ordinal: 802000
workflow_history:
  - at: '2026-12-26T01:44:22Z'
    status: In Progress
  - at: '2026-12-26T01:48:08Z'
    checked: {ac: [1, 2, 3], dod: [1, 2, 3, 4]}
  - at: '2026-12-26T01:48:10Z'
    from: In Progress
    status: Done
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The ID of a planned group starts with the ID of its container, and the page of the draft does not show it. After `groma edit shop-api --id store-api` the same page therefore plans a group with another ID. The icon, color and tags stand under the old ID, so the next write of the page deletes them for good. Backlog tasks that reference the group lose it too.

Reproduced on `main` at a9832411: a group with an icon, a color and a tag, then a rename of its container. Accepting a planned container in place of a found one, in which another draft plans a group, does the same.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 After a container gets another ID, the groups that drafts plan in it keep their IDs, icons, colors and tags.
- [x] #2 The same holds when a planned container is accepted in place of a found one in which another draft plans a group.
- [x] #3 The stored page of a draft shows the ID of every group it plans.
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
Where it belongs. OKF: a group line is ordinary Markdown in the body of the page, and its ID is inline code there, as for a renamed part today. C4: a group is no element and no level. Groma interprets the ID, and the page (`src/drafts/`) owns it.

1. `plannedText` in `src/drafts/write-page.ts` writes the ID of every group on its line. Reading already takes an ID that stands there, so every way in which a container gets another ID is covered at once: a rename, an accepted container that takes the place of a found one, and a page in which an agent renames a planned container.
2. Writing the ID only once a container gets another one was the alternative. It needs the resolved draft in each of those places and leaves the same trap for the next one.
3. Docs: the ID of a group in the contract (`docs/component-markdown.md`) and in the guide for agents (`docs/agent-instructions/draft.md`).

Test: extend "a draft follows what changes under it" in `test-bun/draft-pages.test.ts` with a group that has an icon.
- Rule: a draft follows a renamed surface (contract), and tasks reference planned parts by ID.
- Wrong result: after the rename the group has another ID and no icon.
- Gap: the test renames a surface that holds only a component.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Reproduced with the commands on `main` first, in three ways: `groma edit shop-api --id store-api`, `groma accept mailer start` while another draft plans a group in `start`, and a stored page sent again with another name for its planned container. The first two dropped the looks, the third refused the page.

Verification:
- The extended test fails before the fix (the group became `backend-community`) and passes after it.
- The three cases with the commands on the fixed code: the group keeps its ID, icon, color and tags. When its first component is built afterwards, the group record gets the same ID and looks.
- A project with drafts of groma 1.0.0, whose first write is the rename, keeps the group too.
- `bun run check` in parts: lint without findings in changed files, types, 26 Node tests and 900 Bun tests. The compiler and packaging tests run on GitHub.

Limit: a page that has no ID on the line of a group, because someone wrote the file by hand, still loses the looks with the first rename.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
The stored line of a planned group always has its ID, so the group keeps it, with its icon, color, tags and the tasks that name it, when its container gets another ID.

One rule in `src/drafts/write-page.ts` covers a rename, an accepted container that takes the place of a found one, and a planned container that an agent renames on the page. The contract and the guide for agents say it.
<!-- SECTION:FINAL_SUMMARY:END -->
