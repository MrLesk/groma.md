---
id: TASK-767
title: Copy and paste drafts between maps and chats
status: To Do
assignee: []
created_date: '2026-12-24T22:49:08Z'
updated_date: '2026-12-24T22:49:24Z'
field_updated_at:
  content: '2026-12-24T22:49:24.718Z'
labels: []
milestone: m-7
dependencies:
  - TASK-766
references:
  - browser-map
priority: medium
type: feature
ordinal: 797000
workflow_history:
  - at: '2026-12-24T22:49:09Z'
    status: To Do
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
A good structure is worth using again: a webhook service from another project, a layout a colleague sends in a chat, a page an agent wrote elsewhere. With one page per draft, copying is copying text. This replaces the idea of a separate plan bundle with export and import commands (TASK-562).
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Selected parts, drafted or real, can be copied from the map as a draft page that any Markdown reader can read.
- [ ] #2 Pasting such a page on the map hangs its parts at the pointer in their arrangement. They land where the person puts them, on a surface that fits, and the map makes room.
- [ ] #3 Pasted parts get ids that are free in this project. People and external systems that exist here are used instead of doubled.
- [ ] #4 Text that is not a draft page is refused with the reason, and nothing changes.
- [ ] #5 Pasting adds to the open draft or starts a new one, and Save stores it like a drawn draft.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Acceptance criteria have objective verification evidence.
- [ ] #2 Relevant checks pass and changes remain task-scoped.
- [ ] #3 Public contracts or documentation are updated when behavior changes.
- [ ] #4 Implementation Plan reflects the final approach; correction history and verification are recorded in Implementation Notes.
<!-- DOD:END -->
