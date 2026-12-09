---
id: TASK-696
title: Accept draft containers and systems once descendants are matched or stable
status: Done
assignee:
  - '@antigravity'
created_date: '2026-12-09T21:37:00Z'
updated_date: '2026-12-09T21:46:44Z'
labels: []
dependencies: []
references:
  - src/origin.ts
  - src/accept.ts
  - src/viewers/web/organisms/details.ts
  - src/scan-reconciler.ts
  - src/instructions.ts
  - test/accept.test.ts
  - test-bun/scan-entrypoints.test.ts
  - test-bun/inspect-details.test.ts
documentation:
  - docs/product-model.md
  - docs/agent-instructions/structure.md
modified_files:
  - src/origin.ts
  - src/accept.ts
  - src/viewers/web/organisms/details.ts
  - src/scan-entrypoints.ts
  - src/scan-reconciler.ts
  - src/instructions.ts
  - docs/product-model.md
  - docs/agent-instructions/structure.md
  - test/accept.test.ts
  - test-bun/inspect-details.test.ts
  - test-bun/scan-entrypoints.test.ts
type: bug
ordinal: 730000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Only components can declare groma.code (code-reference.ts), and internal containers and systems can only be authored as drafts (add.ts). Because acceptGhost (src/accept.ts) and web inspectDetails (src/viewers/web/organisms/details.ts) require element.code.length > 0 directly on the target element, drafted containers and systems remain permanently stuck as ghosts (#170, #212). In addition, placeEntries in src/scan-reconciler.ts creates a duplicate stable container instead of reusing an empty draft container whose name matches a scanned entry point.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 acceptGhost and groma accept succeed on a draft container or system when at least one descendant has scanned code or stable status, while empty or unimplemented draft boundaries still fail with no scan match
- [x] #2 Web inspectDetails exposes matchedGhost: true (and Edit -> Accept) for matched draft containers and systems using the same shared domain predicate as CLI accept
- [x] #3 Scanning an execution entry point whose name matches an empty draft container under the same system places the entry components into that draft container and increments summary.matched without creating a duplicate sibling container
- [x] #4 bun run check passes across Biome, TypeScript, and the Node and Bun test suites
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
1. Add browser-safe isMatchedGhost(element, elements) in src/origin.ts so components require element.code.length > 0 while containers and systems require at least one descendant with code.length > 0 or stable status.
2. Update src/accept.ts and src/viewers/web/organisms/details.ts to evaluate ghost acceptance with isMatchedGhost.
3. Update entryPointPlacements in src/scan-entrypoints.ts and placeEntries in src/scan-reconciler.ts to reuse an empty draft container matching placement.name under placement.system and count summary.matched += 1 instead of creating a duplicate sibling container.
4. Update docs/product-model.md, docs/agent-instructions/structure.md, and src/instructions.ts to reflect container and system acceptance.
5. Extend test/accept.test.ts, test-bun/inspect-details.test.ts, and test-bun/scan-entrypoints.test.ts.
   - Test 1 (test/accept.test.ts): (a) Authority: approved user plan (#170, #212) and AC #1; (b) Wrong result detected: draft container or system with scanned or stable descendants returning unmatched, or empty/unmatched-descendant draft boundary being accepted prematurely; (c) Gap: accept.test.ts only covers component ghosts.
   - Test 2 (test-bun/inspect-details.test.ts): (a) Authority: approved user plan and AC #2; (b) Wrong result detected: web details hiding Edit -> Accept (matchedGhost: false) on a draft container or system with scanned/stable descendants, or showing Accept on an empty draft boundary; (c) Gap: inspect-details.test.ts has no coverage for draft container/system matchedGhost.
   - Test 3 (test-bun/scan-entrypoints.test.ts): (a) Authority: approved user plan and AC #3; (b) Wrong result detected: placeEntries spawning a duplicate stable container next to an empty draft container of the same name instead of populating the draft container and counting matched: 1; (c) Gap: scan-entrypoints.test.ts does not test entry placement when a matching draft container exists.
6. Run bun run check, codehygiene, and specification/quality reviews.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Verification and reviews:
- Biome lint passed with 0 diagnostics on all 9 touched TypeScript files; scrollbar lint passed; tsc --noEmit reported 0 diagnostics across all TASK-696 and existing repository files (while concurrent sibling task TASK-695 had 1 in-progress diagnostic in its untracked src/history/supergraph-history.ts).
- Full Node test suite passed (29 pass, 0 fail) and full Bun test suite passed (978 pass, 67 skip, 0 fail, 24864 expect() calls).
- cccc cognitive complexity max across new/modified functions: 13 (hasMatchedDescendant in src/origin.ts, below Biome 15 ceiling).
- codehygiene run across all 9 touched TypeScript files: >= 0.881/1 on code/test files with 0 squiggles in touched lines.
- Specification and quality reviews passed with all touched files <= 500 lines (src/scan-reconciler.ts kept at 500 lines by placing emptyDraftContainer and resolveEntryContainer in src/scan-entrypoints.ts).
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Added shared browser-safe isMatchedGhost(element, elements) in src/origin.ts and wired it into src/accept.ts and src/viewers/web/organisms/details.ts so draft containers and systems can be accepted via CLI and web once at least one descendant owns scanned code or has stable status, while empty or unimplemented ghost boundaries still fail with no scan match (#170, #212). Updated src/scan-entrypoints.ts and src/scan-reconciler.ts so scanning an execution entry point whose name matches an empty draft container populates that draft container and increments summary.matched instead of creating a duplicate sibling container. Updated documentation and verified across Node (29 pass) and Bun (978 pass) test suites, Biome lint, scrollbar lint, TypeScript, and codehygiene.
<!-- SECTION:FINAL_SUMMARY:END -->
