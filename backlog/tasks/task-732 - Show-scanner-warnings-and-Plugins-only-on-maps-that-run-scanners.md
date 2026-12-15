---
id: TASK-732
title: Show scanner warnings and Plugins only on maps that run scanners
status: To Do
assignee: []
created_date: '2026-12-15T22:31:45Z'
labels: []
dependencies: []
type: bug
ordinal: 765000
workflow_history:
  - at: '2026-12-15T22:31:45Z'
    status: To Do
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Anyone who opens groma web on a repository that mounts other projects sees an amber "Scanning needs attention" triangle on the combined map, also inside Backlog.md's Architecture page. Clicking it, or Settings then Plugins, opens a dialog that says "Could not load plugins: SyntaxError: Unexpected token '<'". The combined map runs no scanners; each mounted project scans on its own map. The page still asks for plugin settings and reads the map page it gets back as an error. The warning is false and makes a healthy workspace look broken.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 A combined map, at a superproject root or at a nested superproject, shows no scanning warning, no Plugins entry and no Set up scanners action, and its page makes no failing plugin request.
- [ ] #2 Settings on a standalone combined map still offers Theme; in the Backlog embed, where Theme is hidden, a combined map shows no Settings button.
- [ ] #3 A single project's map, including a mounted project opened from the project switcher, keeps its scanning warning, Plugins dialog and live plugin updates.
- [ ] #4 Read-only and exported maps behave as before.
- [ ] #5 The web viewer documentation says that scanner state and plugins are managed on each project's own map.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Acceptance criteria have objective verification evidence.
- [ ] #2 Relevant checks pass and changes remain task-scoped.
- [ ] #3 Public contracts or documentation are updated when behavior changes.
- [ ] #4 Implementation Plan reflects the final approach; correction history and verification are recorded in Implementation Notes.
<!-- DOD:END -->
