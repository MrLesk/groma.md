---
id: TASK-766
title: Draw drafts on the web map
status: To Do
assignee: []
created_date: '2026-12-24T22:49:07Z'
updated_date: '2026-12-25T08:00:09Z'
field_updated_at:
  content: '2026-12-25T08:00:09.634Z'
labels: []
milestone: m-7
dependencies:
  - TASK-765
references:
  - browser-map
  - web-editing
priority: medium
type: feature
ordinal: 796000
workflow_history:
  - at: '2026-12-24T22:49:08Z'
    status: To Do
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Planning by typing a page suits agents. A person who thinks about architecture wants to put a component where it belongs, name it and connect it, the way they would on a whiteboard, and end up with the same page. The drawing tools of September were never finished and followed the opposite rule: Groma chose every position.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 A drawing bar offers person, external system, system, container, component and a connection arrow. It opens on hover with the name under each icon, always shows the names on touch, and each tool has a key.
- [ ] #2 A chosen part hangs at the pointer, shows which surface it would stand on, lands where the person puts it and is named in place.
- [ ] #3 A part stays where it was put after reloading and after a scan. Its place is stored in the draft page.
- [ ] #4 Drawn parts can be connected, moved, renamed, described and removed, and every step can be undone until Save.
- [ ] #5 Everything drawn until Save becomes one draft page with a name. Cancel changes nothing.
- [ ] #6 An existing draft can be opened for drawing. Saving a changed plan takes its approval back.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Acceptance criteria have objective verification evidence.
- [ ] #2 Relevant checks pass and changes remain task-scoped.
- [ ] #3 Public contracts or documentation are updated when behavior changes.
- [ ] #4 Implementation Plan reflects the final approach; correction history and verification are recorded in Implementation Notes.
<!-- DOD:END -->
