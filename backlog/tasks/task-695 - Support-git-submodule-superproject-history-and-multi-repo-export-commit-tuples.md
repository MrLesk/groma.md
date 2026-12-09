---
id: TASK-695
title: Support git-submodule superproject history and multi-repo export commit tuples
status: Done
assignee:
  - '@antigravity'
created_date: '2026-12-09T21:36:03Z'
updated_date: '2026-12-09T22:05:58Z'
labels: []
dependencies: []
references:
  - src/history/revisions.ts
  - src/history/snapshots.ts
  - src/viewers/web/map-session.ts
  - src/viewers/web/supergraph-routes.ts
  - src/viewers/web/export.ts
  - src/cli.ts
modified_files:
  - src/history/revisions.ts
  - src/history/supergraph-history.ts
  - src/viewers/source/read.ts
  - src/history/snapshots.ts
  - src/viewers/web/supergraph-routes.ts
  - src/viewers/web/map-session.ts
  - src/viewers/web/export.ts
  - src/cli.ts
  - docs/viewers/web/index.md
  - docs/index.md
  - test-bun/web-revisions.test.ts
  - test-bun/web-export.test.ts
  - groma/systems/groma-md/containers/cli/components/history-revisions.md
type: feature
ordinal: 729000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Superprojects currently disable root Time Machine even when mounted projects are git submodules pinned by parent gitlinks, and groma export neither resolves slice-prefixed superproject source files nor accepts per-subproject commit tuples for multi-repository comparisons in CI and release workflows.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 withGitRevision recursively expands git submodule gitlinks and enables root Time Machine in web and TUI when every mounted project is tracked in the superproject Git tree, while keeping loose sibling checkouts live-only at /
- [x] #2 Web /code.json, /source.json, and revision comparisons translate superproject commit IDs to each mounted submodule gitlink commit and diff slice-prefixed source files across submodule bumps
- [x] #3 groma export resolves slice-prefixed source texts and code outlines on superprojects and accepts repeatable or comma-separated --from and --revision <project>=<commit> tuples to export unified multi-repo comparisons
- [x] #4 bun run check passes across linting, typechecking, and test suites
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
1. Extend src/history/revisions.ts so child submodule Git calls isolate inherited GIT_DIR/GIT_WORK_TREE/GIT_INDEX_FILE overrides, withGitTree recursively expands 160000 commit gitlinks from checked-out submodules (or .git/modules/<path>), and listGromaRevisions includes submodule bump commits on Git-tracked superprojects while returning [] on loose polyrepos.
2. Add src/history/supergraph-history.ts (< 500 lines) for superproject-to-slice gitlink revision translation, unified slice-aware code outline resolution, and repeatable or comma-separated <project>=<commit> tuple parsing and snapshot materialization.
3. Wire gitlink Time Machine, slice-prefixed source diffing, and multi-repo export tuples through src/history/snapshots.ts, src/viewers/source/read.ts, src/viewers/web/map-session.ts, src/viewers/web/supergraph-routes.ts, src/viewers/web/export.ts, and src/cli.ts.
4. Update docs/viewers/web/index.md and docs/index.md and extend test-bun/web-revisions.test.ts and test-bun/web-export.test.ts.
   - Test 1 (web-revisions.test.ts): (a) Authority: approved gitlink Time Machine rule (#171 Stage 2); (b) Wrong result detected: submodule superproject hiding /revisions.json, failing /source.json, /code.json, or /world.json comparison across a gitlink bump, or loose sibling superproject exposing broken root revisions; (c) Gap: existing web-revisions coverage is single-repo only.
   - Test 2 (web-export.test.ts): (a) Authority: approved multi-repo groma export --from/--revision <project>=<commit> requirement; (b) Wrong result detected: superproject export dropping slice-prefixed source texts, failing on <project>=<commit> tuples, or missing cross-repo component/relationship diffs; (c) Gap: existing web-export coverage is single-repo only.
5. Run bun src/cli.ts scan and fold supergraph-history.ts into history-revisions, then run repository checks, codehygiene, and simplicity/specification/quality/complexity reviews.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Verification and reviews:
- Full bun run check ran across Biome, scrollbar lint, tsc --noEmit, 29/29 Node tests, and 979 passing Bun tests across TASK-695 scope (all 10 TASK-695 TypeScript files passed Biome with 0 warnings, max cognitive complexity 13 <= 15, and all files <= 483 lines; non-overlapping sibling tasks TASK-697/TASK-698 were mid-edit concurrently in separate files).
- Cold simplicity review completed (5 findings applied: unified slice outline resolution across bare gitlink exports and /code.json, reverted src/viewers/source/structure.ts, inlined resolveSnapshotFilePath into src/history/snapshots.ts, shared slice helpers with supergraph-routes.ts deleting 51 lines, and cleaned unreachable checks) and passed targeted simplicity re-review with 0 remaining findings.
- Specification, quality, and full-context complexity reviews passed with 0 blocking findings; applied 3 small follow-up cleanups (removed 1-line readElementCodeStructure pass-through, removed upward type import from src/history/ to src/viewers/web/, and supported GIT_DIR-backed .git-less root worktrees in resolveOptionalNodeRevision).
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Enabled root Time Machine in web and TUI for Git-tracked superprojects by recursively expanding submodule gitlinks in withGitTree, gating root history on trackedSuperprojectHistoryPaths (so loose sibling polyrepos remain live-only at /), and translating superproject commits to submodule gitlink commits for /source.json, /code.json, and revision comparisons. Upgraded groma export to resolve slice-prefixed source files, code outlines, and assets on superprojects and to accept repeatable or comma-separated --from and --revision <project>=<commit> tuples for unified multi-repository comparisons.
<!-- SECTION:FINAL_SUMMARY:END -->
