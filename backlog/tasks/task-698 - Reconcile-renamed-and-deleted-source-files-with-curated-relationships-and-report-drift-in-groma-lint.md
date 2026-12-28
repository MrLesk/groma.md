---
id: TASK-698
title: >-
  Reconcile renamed and deleted source files with curated relationships and
  report drift in groma lint
status: Done
assignee:
  - '@antigravity'
created_date: '2026-12-09T21:48:26Z'
updated_date: '2026-12-10T21:42:55Z'
labels: []
dependencies: []
references:
  - src/scan-reconciler.ts
  - src/relation.ts
  - src/removable.ts
  - src/remove.ts
  - src/edit.ts
  - src/authoring.ts
  - src/write-commands.ts
  - src/supergraph-links.ts
  - src/lint-command.ts
modified_files:
  - src/scan-renames.ts
  - src/scan-reconciler.ts
  - src/removable.ts
  - src/remove.ts
  - src/lint-drift.ts
  - src/lint-command.ts
  - docs/component-markdown.md
  - docs/architecture-findings.md
  - src/relation.ts
  - src/supergraph-links.ts
  - src/supergraph-flows.ts
  - src/supergraph.ts
  - src/edit.ts
  - src/authoring.ts
  - src/write-commands.ts
  - test-bun/reconcile-drift.test.ts
  - groma/systems/groma-md/containers/cli/components/scan-reconciliation.md
  - groma/systems/groma-md/containers/cli/components/architecture-view-model.md
  - groma/systems/groma-md/containers/cli/components/lint-command.md
  - groma/systems/groma-md/containers/cli/components/plugin-settings.md
type: feature
ordinal: 732000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Renaming or deleting source files breaks curated architectures in three ways (#128): (1) groma scan ignores Git file renames, spawning duplicate uncurated components and leaving groma.code and authored relationship links on dead paths; (2) protectedFiles in scan-reconciler freezes deleted files in groma.code whenever an authored relationship mentions them, blocking component removal without manual detach; and (3) once a deleted file loses its owner, groma remove, groma remove relation, and groma edit relation deadlock while stale relationships stay hidden off the map with no groma lint diagnostic.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 groma scan follows unambiguous 1-to-1 Git file renames (staged and committed) for missing groma.code and relationship files, updating groma.code and stored relationships in place without creating duplicate components or breaking flows
- [x] #2 groma scan removes deleted files from groma.code when their owning scanner runs (protecting only absent-scanner derived rows and endpoints still required by resolving flows so scans never make the architecture unloadable) while preserving authored relationship prose
- [x] #3 groma edit relation supports --new-source and --new-target repointing, groma remove relation removes unowned authored rows when unused by resolving flows, and groma remove unblocks empty components without trapping users when waiting relationship source files were deleted
- [x] #4 groma lint reports stored single-repo and superproject authored or draft relationships with missing or unowned file endpoints and components holding waiting detached relationships, exiting 1 when drift exists
- [x] #5 bun run check passes across Biome, TypeScript, and the Node and Bun test suites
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
1. Add src/scan-renames.ts (< 250 lines) to detect unambiguous 1-to-1 Git file renames (staged in index and committed since each missing file disappeared) toward currently unowned scanned files, apply renames in place across component groma.code and stored relationships, and compute flowProtectedFiles so dropping a deleted file on scan never breaks a currently resolving flow.
2. Update src/scan-reconciler.ts (<= 500 lines) to apply Git file renames before reconciliation (reloading records only when renames occur) and narrow protectedFiles to absent-scanner derived rows plus flowProtectedFiles so genuinely deleted files leave groma.code while authored relationship rows stay preserved.
3. Split superproject flow operations into src/supergraph-flows.ts (< 200 lines) to keep src/supergraph-links.ts under 500 lines, and extend src/removable.ts, src/remove.ts, src/relation.ts, src/edit.ts, src/authoring.ts, src/write-commands.ts, src/supergraph-links.ts, and src/supergraph.ts so groma remove relation accepts authored rows with unowned endpoints, groma edit relation accepts --new-source and --new-target to repoint endpoints atomically (preserving resolving flows and allowing broken flows to be repaired), and groma remove gives actionable guidance on stale waiting rows.
4. Add Markdown-based drift inspection in src/lint-drift.ts and wire it into src/lint-command.ts so groma lint works even without installed scanners to report stale single-repo and superproject relationships with missing or unowned file endpoints and waiting detached rows, exiting 1 when drift exists.
5. Update docs/component-markdown.md and docs/architecture-findings.md, add test-bun/reconcile-drift.test.ts, fold new source files into groma/ architecture components, and run bun run check, codehygiene, and simplicity/specification/quality/complexity reviews.
   - Test 1 (Git rename reconciliation): (a) Authority: approved #128 plan and AC #1; (b) Wrong result detected: git mv or committed file rename creating a duplicate singleton component, losing curated prose/flows, or leaving relationship rows pointing at the old path; (c) Gap: existing rename.test.ts covers element --id renames only, not source-file Git renames.
   - Test 2 (Deleted source file + repoint/remove + lint drift across single-repo and superproject): (a) Authority: approved #128 plan, AC #2-#4, and removal.test.ts contract; (b) Wrong result detected: deleted file with an authored relationship remaining stuck in groma.code after scan, groma lint missing stale file endpoints, groma edit relation failing to repoint an unowned endpoint, or groma remove relation / groma remove deadlocking on a deleted file; (c) Gap: removal.test.ts only tests a component with zero authored relationships.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Verification and reviews:
- NO_COLOR=1 bun run check passed (Biome lint 0 warnings on all 14 touched files, scrollbar lint passed, tsc --noEmit passed, Node suite 29 pass / 0 fail, Bun suite 990 pass / 67 skip / 0 fail across 183 files).
- codehygiene run across all 14 touched TypeScript files (all >= 0.820/1, 8 files silent); split superproject flow persistence into src/supergraph-flows.ts and extracted helper functions in src/supergraph-links.ts and src/scan-renames.ts so all files stay well under 500 lines and cognitive complexity <= 14.
- Cold simplicity review and targeted re-review passed (0 blocking findings): consolidated pre-scan loading into prepareScanArchitecture, switched parent-commit lookup to git log --diff-filter=D -n 1 --format=%P, simplified brokenResolvingFlowIds, shared RelationInput and displaySuperEndpoint in supergraph-links.ts, and updated lint-command.md component prose.
- Specification, quality, and full-context complexity reviews completed: unified stale-endpoint detection across lint-drift.ts, relation.ts, supergraph-links.ts, and removable.ts via hasCheckedOutSourceTree and isStaleRelationshipEndpoint, and narrowed flowProtectedFiles to surviving connections whose flow step has no other naturally surviving connection.
- Non-blocking follow-ups recorded: (1) import hasSuperprojectFlow directly from ./supergraph-flows.ts in src/project-cli.ts once concurrent work settles; (2) support git diff --relative rename detection when a Groma project lives in a subdirectory of a monorepo Git root.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Resolved GitHub #128 architecture drift after source file renames and deletions. Added Git rename tracking in src/scan-renames.ts so groma scan follows unambiguous 1-to-1 staged and committed file renames in place across groma.code and stored relationships without spawning duplicate components or breaking flows. Narrowed scan-reconciler protectedFiles to absent-scanner derived rows plus flow-essential surviving endpoints so deleted files leave groma.code on scan while preserving authored relationship prose and repository loadability. Added --new-source and --new-target repointing to groma edit relation, enabled groma remove relation on missing or unowned file endpoints across single-repo and superproject records, replaced the unwinnable groma scan message on empty components holding deleted-file rows in groma remove, and added scanner-free stale-relationship and waiting-row drift reporting to groma lint. Verified with bun run check (990 Bun + 29 Node tests passing).
<!-- SECTION:FINAL_SUMMARY:END -->
