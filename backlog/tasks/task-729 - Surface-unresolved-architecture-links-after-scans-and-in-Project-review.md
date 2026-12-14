---
id: TASK-729
title: Surface unresolved architecture links after scans and in Project review
status: Done
assignee:
  - '@codex'
created_date: '2026-12-14T21:00:30Z'
updated_date: '2026-12-14T21:35:55Z'
field_updated_at:
  status: '2026-12-14T21:35:55.835Z'
  content: '2026-12-14T21:35:55.836Z'
labels: []
dependencies: []
references:
  - lint-command
  - scan-reconciliation
  - duplicate-review-panel
  - web-page
  - architecture-relationships
  - architecture-authoring
modified_files:
  - test-bun/reconcile-drift.test.ts
  - src/types.ts
  - src/supergraph-links.ts
  - src/lint-drift.ts
  - src/empty-world.ts
  - src/cli.ts
  - src/flow-model.ts
  - src/supergraph-flows.ts
  - src/annotate.ts
  - src/core.ts
  - src/viewers/web/runtime.ts
  - src/viewers/web/map-session.ts
  - src/viewers/web/export.ts
  - src/supergraph.ts
  - src/viewers/web/supergraph-routes.ts
  - src/authoring.ts
  - src/viewers/web/atoms/text.ts
  - src/viewers/web/duplicates/view.ts
  - src/viewers/web/duplicates/control.ts
  - src/viewers/web/review/repair.ts
  - src/viewers/web/review/links.ts
  - src/viewers/web/review/control.ts
  - src/viewers/web/render.ts
  - test-bun/detach.test.ts
  - docs/agent-instructions/relationships.md
  - docs/agent-instructions/inspect.md
  - docs/viewers/web/index.md
  - src/instructions.ts
  - src/relation.ts
  - docs/agent-instructions/index.md
  - groma/groups/browser-map-architecture-panels.md
  - >-
    groma/systems/groma-md/containers/browser-map/components/duplicate-review-panel.md
  - src/edit.ts
type: feature
ordinal: 762000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
When a source file disappears without a confirmed Git rename, an authored relationship can fall off the map. A developer running a scan or opening the map in Backlog should find the affected link and be able to correct it without reading or editing architecture Markdown.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 A scan reports unresolved authored source links and directs the reader to the affected paths. Clear Git renames keep following the existing scan rules.
- [x] #2 The live map shows the same unresolved links in Project review, including when Backlog opens the saved map without a scan. A link identifies its project and missing or unowned endpoint.
- [x] #3 A developer can point an unresolved link to a replacement or remove the link from a writable map with the normal approval controls and flow checks. Reading, cancelling and read-only views never change a relationship.
- [x] #4 The fixed link leaves review after saving, and duplicate review remains available. CLI help and agent guidance describe the repair path.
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
1. Use the existing lint rules and authored Markdown rows as the source for missing and unowned endpoints. Keep C4 relationships attached to their source and preserve the original description and technology.
2. Report unresolved links after scanning and include them in live Project review, using the existing relationship edit and remove operations and write forms. Preserve ownership in multi-project maps.
3. Extend the drift and web flow coverage. The current deletion fixture proves lint and CLI edits but misses a silent scan and an empty review on live and embedded maps. Check removal protections and refresh in Chrome, then run the repository checks.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Scanned an isolated checkout with this task’s files. Applied the CLI-produced architecture changes and checked that every tracked file matches the scanned result.

Regression evidence
- The original scan output did not identify lost links. The live map did not expose them and a missing step could prevent opening a superproject. The scan, lint and live tests now find the saved relationship and distinguish missing files from files without an owner. Detached bundles retain their protections.
- Added a nested project with a local and shared relationship using the same paths. Confirmed ownership of both writes and preserved parent flow steps. A regression test failed when the parent could be broken, then passed for both remove and replace. A second failed when a broken child step blocked a separate repair. That case now passes too.
- Checked the actual compiled scan help and task guidance. Checked Project review on a disposable pre-repair Backlog map in Chrome at desktop and phone widths. A read found all 18 broken links. Cancel and invalid input left the count alone. Replace and Remove reduced it to 16. A standalone change left 15 and the embedded map read the same result. Duplicate review remained available with 114 groups.
- The full repository check passed with 1,002 tests, 67 skipped, and no failures. After splitting a dense expression, typecheck, Biome, 38 affected tests and codehygiene passed. Cold and full-context reviews led to the parent flow guard, correction of agent guidance, child-flow repair and unified edit validation. Completed the specification and quality checks.
- Updated the architecture through the CLI in an isolated checkout. The final scan created no new records and matched both tracked files. Missing local Go, Java and Rust workers retained their saved data and the local C# scanner reported its existing partial-method warning.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Scans and live Project review now identify unresolved authored file links. Replace and Remove use the existing relationship writers and preserve each project's ownership, including inside Backlog. Flows that still work stay protected, and a missing relationship is visible without drawing an incomplete flow. The CLI, agent guidance and viewer documentation explain the repair path. No link is changed by opening the map.
<!-- SECTION:FINAL_SUMMARY:END -->
