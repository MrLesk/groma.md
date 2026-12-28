---
id: TASK-694
title: >-
  Upgrade Web Overview editors to CodeMirror 6 with assets store, rendered
  Markdown, and right-panel Back stack
status: Done
assignee:
  - '@antigravity'
created_date: '2026-12-09T07:32:38Z'
updated_date: '2026-12-09T08:45:54Z'
labels: []
dependencies: []
references:
  - src/viewers/web/project/editor.ts
  - src/viewers/web/organisms/write-view.ts
  - src/viewers/web/organisms/details.ts
  - src/viewers/web/render.ts
  - src/viewers/web/server.ts
  - src/viewers/web/export.ts
modified_files:
  - package.json
  - bun.lock
  - src/architecture-markdown.ts
  - src/markdown-emitter.ts
  - src/curate-rename.ts
  - src/architecture-reader.ts
  - docs/component-markdown.md
  - src/assets.ts
  - src/viewers/web/map-session.ts
  - src/viewers/web/data.ts
  - src/viewers/web/export.ts
  - src/viewers/web/markdown/context.ts
  - src/viewers/web/markdown/html-to-markdown.ts
  - src/viewers/web/markdown/commands.ts
  - src/viewers/web/markdown/render-markdown.ts
  - src/viewers/web/markdown/codemirror-setup.ts
  - src/viewers/web/markdown/toolbar.ts
  - src/viewers/web/markdown/styles.ts
  - src/viewers/web/markdown/editor.ts
  - src/viewers/web/markdown/details-history.ts
  - src/viewers/web/atoms/write-form.ts
  - src/viewers/web/organisms/write-view.ts
  - src/viewers/web/project/editor.ts
  - src/viewers/web/editing/create.ts
  - src/viewers/web/chrome/add.ts
  - src/viewers/web/organisms/details.ts
  - src/viewers/web/organisms/group-details.ts
  - src/viewers/web/flow/reader.ts
  - src/viewers/web/task-diff/view.ts
  - src/viewers/web/render.ts
  - test-bun/web-markdown-assets.test.ts
  - groma/systems/groma-md/containers/browser-map/components/web-details.md
  - groma/systems/groma-md/containers/browser-map/components/web-editing.md
  - groma/systems/groma-md/containers/cli/components/markdown-storage.md
ordinal: 728000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Web write views and dialogs edit Markdown Overviews in plain textareas with no formatting toolbar, picture upload, or Split view, reading panes render element/group/flow Overviews as unformatted plain text, and clicking linked element, group, flow, or Backlog task IDs inside #details lacks automatic linking and a shared Back stack.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Multiline Overview fields in write-view, project editor, create dialog, and add dialog use a shared CodeMirror 6 editor with Write/Split/Preview tabs persisted in localStorage (defaulting to Write), a fixed-width 140px text-style dropdown, Jira/GitHub formatting tools, @ID record picker, and rich HTML paste-as-Markdown while preserving write-form approval and mayLeaveWriteView
- [x] #2 Groma stores uploaded images and PDFs in <groma-root>/assets/ (ignored by C4 concept scanning), serves POST /api/assets and /assets/* with SVG CSP sandboxing in project and workspace web servers, and copies referenced assets during groma export
- [x] #3 Element, group, flow, and task reading views render sanitized Markdown Overviews with auto-linked C4 element/group/flow and Backlog task IDs that navigate inside #details with a Back return stack and scroll restoration (or open in a new tab on Cmd/Ctrl+Click and while an unsaved write view is active)
- [x] #4 bun run check (Biome lint, scrollbar lint, typecheck, Node and Bun tests), codehygiene, and bun run build pass with all touched files at or under 500 lines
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
1. Install CodeMirror 6 packages in package.json and add <groma-root>/assets/ storage, scanner/index ignore rules, POST /api/assets and /assets/* routes (with SVG CSP sandbox) in project and workspace web servers, and static export asset copying.
2. Build shared vanilla-TS CodeMirror 6 Markdown editor under src/viewers/web/markdown/ (<= 500 lines per file, scrollbar CSS only in atoms/chrome.ts) with Write/Split/Preview localStorage persistence, fixed 140px text-style dropdown, Jira/GitHub formatting tools, @ID record picker, asset upload, and rich HTML paste-as-Markdown.
3. Wire the Markdown editor into write-view.ts, project/editor.ts, editing/create.ts, and chrome/add.ts while preserving write-form approval and mayLeaveWriteView.
4. Render sanitized Markdown Overviews in details.ts, group-details.ts, flow/reader.ts, and task-diff/view.ts with auto-linked C4 element/group/flow and Backlog task IDs, and add a #details Back return stack with scroll restoration in render.ts.
5. Add focused tests and run bun run check, codehygiene, and bun run build.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Preserved rich Markdown above level-two sections in elementOverview and replaceLeadProse, updated curate-rename to keep bundle-relative assets/ links intact on path moves, and updated docs/component-markdown.md.

Added src/assets.ts (<groma-root>/assets/ atomic writes, OKF index refresh, C4 concept scan ignore in architecture-reader, POST /api/assets and GET /assets/* with SVG CSP sandbox headers in map-session, and referenced asset copying in exportWebViewer).

Built shared CodeMirror 6 Markdown editor, fixed-width 140px text-style dropdown, Jira/GitHub toolbar, @ID record picker, HTML paste-as-Markdown, sanitized Comark AST renderer with auto-linked C4/Backlog IDs, and #details Back return stack under src/viewers/web/markdown/.

Folded scanned components into markdown-storage, web-editing, and web-details. Verified NO_COLOR=1 bun run check (Biome lint, scrollbar lint, typecheck, 28/28 Node tests, 976/976 Bun tests), codehygiene --check (exit 0), bun run build (exit 0), and wc -l <= 496 across all touched files.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Upgraded Groma web Overview editing and reading to a shared zero-shift CodeMirror 6 Markdown editor with Write/Split/Preview mode persistence, a fixed-width 140px text-style dropdown, Jira/GitHub formatting tools, @ID record picker, rich HTML paste-as-Markdown, <groma-root>/assets/ storage and serving (with SVG CSP sandboxing and static export copying), sanitized Markdown reading panes with auto-linked C4 and Backlog IDs, and a #details Back return stack with scroll restoration.
<!-- SECTION:FINAL_SUMMARY:END -->
