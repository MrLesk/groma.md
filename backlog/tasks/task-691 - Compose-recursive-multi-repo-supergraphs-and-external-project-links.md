---
id: TASK-691
title: Compose recursive multi-repo supergraphs and external project links
status: Done
assignee: []
created_date: '2026-12-06T23:40:12Z'
updated_date: '2026-12-07T21:53:29Z'
labels: []
dependencies: []
references:
  - src/config.ts
  - src/architecture-model.ts
  - src/core.ts
  - src/sheet/place.ts
  - src/viewers/web/workspace/server.ts
  - src/cli.ts
modified_files:
  - src/config.ts
  - src/initialize.ts
  - src/project-discovery.ts
  - src/types.ts
  - src/authoring-conflict.ts
  - src/architecture-model.ts
  - src/markdown-emitter.ts
  - src/add.ts
  - src/edit.ts
  - src/supergraph.ts
  - src/core.ts
  - src/sheet/place.ts
  - src/work/supergraph-work.ts
  - src/work/sources.ts
  - src/viewers/web/payload.ts
  - src/project-profile.ts
  - src/viewers/web/runtime.ts
  - src/view-host.ts
  - src/plain-world.ts
  - src/viewers/web/supergraph-routes.ts
  - src/viewers/web/workspace/mount.ts
  - src/viewers/web/map-session.ts
  - src/viewers/web/organisms/details.ts
  - src/viewers/web/url.ts
  - src/viewers/web/embedding.ts
  - src/viewers/web/page.ts
  - src/viewers/web/render.ts
  - src/viewers/web/workspace/file.ts
  - src/viewers/web/workspace/page.ts
  - src/viewers/web/workspace/server.ts
  - src/viewers/web/server.ts
  - src/project-cli.ts
  - src/init-command.ts
  - src/write-commands.ts
  - src/lint-command.ts
  - src/cli.ts
  - test-bun/web-workspace.test.ts
  - src/supergraph-id.ts
  - docs/config.md
  - docs/viewers/web/index.md
  - groma/systems/groma-md/containers/cli/components/architecture-view-model.md
  - groma/systems/groma-md/containers/cli/components/cli-commands.md
  - groma/systems/groma-md/containers/cli/components/project-setup.md
  - groma/systems/groma-md/containers/cli/components/web-server.md
  - groma/systems/groma-md/containers/cli/components/work-sources.md
  - src/viewers/tui/panes/view.ts
ordinal: 725000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Groma needs to compose nested multi-repository architectures recursively from groma/config.json path lists without separate workspace manifests or eager multi-compiler startup, discover Groma-managed external systems on disk when standalone, stitch them automatically in superprojects, and embed cleanly inside Backlog Web UI.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 groma/config.json supports a relative projects path list with optional scanners and recursive superproject loading with cycle and diamond deduplication
- [x] #2 Upward root discovery stops at uninitialized .git boundaries and CLI commands accept --in <project> plus groma project list/add/remove
- [x] #3 External systems support groma.project relative paths that offer project switching in standalone mode and stitch automatically to internal systems in supergraphs
- [x] #4 groma web at a superproject root serves the combined C4 map with a project scope switcher, per-project routes, ranked 2D multi-system placement, and Backlog iframe task/theme bridge
- [x] #5 bun run check passes across linting, typechecking, and test suites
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
1. Extend GromaConfig with projects relative path array and optional scanners, and add upward .git-bounded root discovery plus recursive project tree resolution.
2. Add groma.project on external systems in model, emitter, CLI add/edit, and Web Edit view.
3. Build supergraph composition (qualified IDs and file paths, actor deduplication, external-to-internal system stitching, linked external resolution, multi-repo work pins, and GROMA_WORK_URL bridge).
4. Upgrade placeRow for ranked 2D multi-system layout, replace the workspace HTML list server with the combined supergraph map + scope switcher + /linked/ external switching, and extend embedding.ts for ?embed=backlog.
5. Add CLI --in <project>, groma project list/add/remove, sequential superproject groma scan, and tests; run bun run check and codehygiene.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Implemented recursive config.json projects discovery, .git boundary ceiling, groma.project external links (/linked/ and supergraph stitching), 2D ranked supergraph placement, combined map with #project-switcher, GROMA_WORK_URL bridge, ?embed=backlog iframe bridge, CLI --in and project list/add/remove. NO_COLOR=1 bun run check passed (971 pass, 0 fail) and codehygiene passed (>= 0.868/1).

Verified live in browser across 2-level acme-platform superproject (combined C4 map with stitched systems, 5 live cross-repo Backlog task pins, recursive #project-switcher) and standalone shop-fe (/linked/checkout-backend/ external project switching), plus fixed ~/.groma/cache ceiling and supergraph GROMA_WORK_URL ordering.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Delivered Groma 2.0 recursive multi-repo supergraph composition via config.json projects, .git//Users/alex root discovery boundaries, external groma.project standalone switching and automatic supergraph stitching, 2D ranked multi-system layout, combined C4 web map with scope switcher, GROMA_WORK_URL loopback work bridge, and ?embed=backlog host integration. Verified via bun run check (971 pass, 0 fail), codehygiene, and live browser testing.
<!-- SECTION:FINAL_SUMMARY:END -->
