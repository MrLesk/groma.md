---
id: TASK-725
title: Remove circular imports in project loading and terminal navigation
status: Done
assignee:
  - '@codex'
created_date: '2026-12-14T00:04:27Z'
updated_date: '2026-12-14T00:16:26Z'
field_updated_at:
  status: '2026-12-14T00:16:26.589Z'
  content: '2026-12-14T00:16:26.589Z'
labels: []
dependencies: []
references:
  - project-setup
  - architecture-view-model
  - tui-navigation
  - tui-flow-reader
modified_files:
  - src/project-state.ts
  - src/initialize.ts
  - src/project-discovery.ts
  - src/supergraph.ts
  - src/viewers/web/project-site.ts
  - src/project-profile.ts
  - src/init-command.ts
  - src/annotate.ts
  - src/core.ts
  - src/supergraph-links.ts
  - src/project-cli.ts
  - src/viewers/web/supergraph-routes.ts
  - src/viewers/tui/navigation-selection.ts
  - src/viewers/tui/navigation.ts
  - src/viewers/tui/navigation-spatial.ts
  - src/viewers/tui/navigation-search.ts
  - src/viewers/tui/navigation-tree.ts
  - src/viewers/tui/navigation-details.ts
  - src/viewers/tui/panes/details.ts
  - src/viewers/tui/panes/view.ts
  - src/viewers/tui/flow-navigation.ts
  - test-bun/flow-navigation.test.ts
  - groma/systems/groma-md/containers/cli/components/architecture-view-model.md
  - groma/systems/groma-md/containers/cli/components/project-setup.md
  - groma/systems/groma-md/containers/cli/components/tui-navigation.md
type: chore
ordinal: 758000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Tracing an opened map currently leads back through its caller. The release review found four run-time import cycles. A developer tracing a project, cross-project flow or terminal selection should be able to follow the dependencies in one direction.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Project setup can read initialization state without loading the setup command through the project profile. A superproject can build annotated elements and query its own flows without calling back into the map loader or the link reader.
- [x] #2 Terminal tree selection, details and flow reading use one set of operations without importing the command dispatcher at run time.
- [x] #3 Check the import graph and existing setup, architecture, flows and navigation behavior. Keep the public commands, stored files and displayed results unchanged.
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
1. Trace the four sets of circular imports and inspect the existing setup, model, navigation and flow tests.
2. Keep read-only setup checks and annotation below the callers that orchestrate them. Import flow lookup from its owner.
3. Share terminal selection operations without the dispatcher and keep the flow operations in the flow reader.
4. Check the source graph, compare project views, run the focused and repository checks, and verify the resulting architecture records.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
The runtime import graph had four cycles in project setup, superproject annotation, flow lookup and terminal navigation. The same check now finds zero. Both the CLI view and the model with its project profile matched the original results byte for byte for Groma and Orbit Cloud. A second architecture scan had no further changes.
The simplicity review moved the remaining selection lookups out of the dispatcher and shared the root filesystem lookup. The final review found no blockers. The 62 focused tests, types, Biome, 29 Node tests and 1,000 Bun tests passed. The full suite skipped 67 tests. Code Hygiene reported no issues on the changed lines.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Project setup, map loading and terminal navigation no longer import their callers. The CLI, rendered data and saved project format are unchanged. The architecture records identify the owners of the three extracted modules.
<!-- SECTION:FINAL_SUMMARY:END -->
