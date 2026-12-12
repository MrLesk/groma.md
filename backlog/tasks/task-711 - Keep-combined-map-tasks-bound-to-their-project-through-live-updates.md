---
id: TASK-711
title: Keep combined map tasks bound to their project through live updates
status: Done
assignee:
  - '@codex'
created_date: '2026-12-12T14:45:11Z'
updated_date: '2026-12-12T14:55:58Z'
labels: []
dependencies: []
references:
  - src/work/supergraph-work.ts
modified_files:
  - test-bun/web-workspace.test.ts
  - src/work/supergraph-work.ts
  - src/supergraph-id.ts
  - src/work/pins.ts
  - src/viewers/web/work/pins.ts
  - src/viewers/web/work/island.ts
  - src/viewers/web/markdown/context.ts
  - src/project-discovery.ts
  - docs/viewers/web/index.md
  - src/viewers/web/markdown/render-markdown.ts
  - src/viewers/web/markdown/codemirror-setup.ts
  - src/viewers/web/work/component-tasks.ts
priority: high
type: bug
ordinal: 745000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
A saved link or open drawer can silently switch projects when one project archives a task and another has the same ID. Adding or removing that duplicate also closes an otherwise valid selection.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Combined task links and open selections remain on their owning project as matching local IDs appear or disappear.
- [x] #2 An unavailable task cannot resolve to a different project. Single-project task IDs and Backlog handoff stay local.
- [x] #3 Pins remain readable and updates preserve the map camera.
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
1. Qualify task IDs once in the combined work source for every project including the root. Keep the local ID for source reads and compact labels.
2. Extend the workspace flow test. The existing fixture only checks an existing collision. Reproduce opening a task before a duplicate appears, then removing the original. Verify the saved link selects the same record or nothing.
3. Exercise standalone and embedded live updates, task links, readable pins and the camera on disposable checkouts. Run project checks and review.

The Markdown viewer currently links unique local task mentions. Check that the generated link and its navigation target use the same stable identity, without resolving an ambiguous mention.

A mounted directory named root was assigned the reserved map key root. Reuse the root/child test with that name to catch two different tasks sharing the same map ID.

The cold review reproduced a wrong Markdown link when an archived project-qualified ID was split at its colon. Extend the flow test to check the full token before and after removal, and use one matcher in the reader and editor.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Verified on isolated maps with two nested storefronts. Before the fix a second task closed the drawer. Both maps now keep the original open, with unchanged zoom and coordinates. Reload opens the owner. After archiving it, standalone selects no task while Backlog displays the read-only original. Old unqualified combined links cannot pick a different project. Fixed the same suffix mix-up in Markdown rendering and CodeMirror.

A mounted directory named root and a project-qualified Markdown mention each reproduced a second identity error. The root/child and Markdown assertions failed before the respective fixes. The full check also encountered the failing Markdown regression while the parser change was in progress. Both targeted flows now pass. Component task rows retain compact local IDs while the action carries the full project key.

Focused map checks passed. The full bun run check passed with 29 Node and 996 Bun tests passing, 67 skipped. Code hygiene reported no findings on touched lines. Simplicity, specification, quality and full-context reviews are complete. Combined links are documented in the web viewer guide.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Combined maps keep the owning project in each task identity. A task in another project can no longer replace the selected task or take over a saved link. Pin labels stay short when unique. Verified in both live maps and the full Groma suite.
<!-- SECTION:FINAL_SUMMARY:END -->
