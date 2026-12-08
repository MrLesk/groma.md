---
id: TASK-693
title: Store cross-repo component relationships and multi-repo flows in superprojects
status: Done
assignee:
  - '@antigravity'
created_date: '2026-12-08T21:31:43Z'
updated_date: '2026-12-08T22:16:21Z'
labels: []
dependencies: []
references:
  - src/supergraph.ts
  - src/architecture-reader.ts
  - src/authoring.ts
  - src/viewers/web/supergraph-routes.ts
  - test-bun/web-workspace.test.ts
modified_files:
  - src/architecture-reader.ts
  - src/supergraph-links.ts
  - src/supergraph.ts
  - src/authoring.ts
  - src/viewers/web/supergraph-routes.ts
  - src/viewers/web/map-session.ts
  - src/project-cli.ts
  - src/write-commands.ts
  - src/plain-world.ts
  - docs/viewers/web/index.md
  - docs/config.md
  - test-bun/web-workspace.test.ts
  - groma/systems/groma-md/containers/cli/components/architecture-view-model.md
  - src/flow-model.ts
  - src/supergraph-id.ts
  - src/core.ts
  - src/edit.ts
type: feature
ordinal: 727000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Stitching external groma.project placeholders directly to internal C4 Systems created Component -> System routes on superproject maps, breaking Groma relationship endpoint invariants, dimming target system containers and components during flow highlighting, breaking 1-hop component neighborhood highlights, and preventing flows from stepping across components in multiple repositories. Cross-repository relationships must touch components/code (or actors and unmounted externals) only and live with multi-repository flows in the superproject groma/ folder.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Mounted external systems with groma.project are suppressed on superproject maps along with coarse child-repo relationships and flows targeting them, never producing internal C4 System or Container endpoints
- [x] #2 Superprojects load and author cross-repository relationships in <superproject>/groma/relationships.md using exact code file endpoints (plus actors, virtual components, and unmounted externals) via CLI and web
- [x] #3 Superprojects load and author multi-repository flows in <superproject>/groma/flows/<id>.md whose steps link elements across mounted repositories and resolve supergraph component relationships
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
1. Allow root-level relationships.md in architecture-reader.ts without reserving the basename for nested scanned components.
2. Create src/supergraph-links.ts (< 500 lines) to read, validate, and author <superproject>/groma/relationships.md (code-file, virtual-component, actor, and unmounted-external endpoints only; never internal systems or containers) and <superproject>/groma/flows/<id>.md (Markdown element links across mounted repositories).
3. Update src/supergraph.ts to suppress mounted groma.project external capsules and coarse child edges/flows targeting them instead of stitching to internal C4 System IDs, and merge root superproject relationships and flows.
4. Route superproject CLI and web writes (authoring.ts, project-cli.ts, write-commands.ts, plain-world.ts, viewers/web/supergraph-routes.ts, viewers/web/map-session.ts) and shared helpers (supergraph-id.ts, flow-model.ts, core.ts, edit.ts) so cross-repo relations and superproject flows read and write at the superproject root while single-repo writes still localize to their child repository.
5. Update docs/config.md, docs/viewers/web/index.md, and test-bun/web-workspace.test.ts. Test justification: (a) Authority: user requirement and component-markdown.md code-endpoint rule; (b) Wrong result detected: mounted external rewritten into a Component -> System edge, internal system accepted as a relation endpoint, or multi-repo flow failing to resolve cross-repo component steps; (c) Gap: existing web-workspace test asserted system-to-system stitching and had no coverage for superproject relationships.md or multi-repo flows.
6. Run bun run check, codehygiene, and cold simplicity, specification, quality, and full-context complexity reviews, then rebuild the live scratch Supergroma demos so http://127.0.0.1:4747/ highlights multi-repo component flows end to end.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Verification and reviews:
- bun run check passed (Biome lint 0 warnings, scrollbar check passed, tsc --noEmit passed, Node and Bun test suites passed with 972 pass, 0 fail).
- codehygiene run across changed TypeScript files; consolidated duplicate flow existence and validation blocks in src/supergraph-links.ts into requireExistingSuperFlow and validateAndSaveSuperFlow.
- Live browser verification on http://127.0.0.1:4747/?flow=authenticate-send-encrypted-message-and-push-to-mobile&view=iso&hide= confirmed all 13 cross-repo component-to-component steps across 4 repositories light up (23 .onpath elements, 13 .route.lit paths, 0 dimmed on-path elements, 0 console/page errors).
- Cold simplicity review completed (8 simplifications applied across supergraph.ts, supergraph-links.ts, core.ts, edit.ts, supergraph-id.ts, and plain-world.ts) and passed targeted re-review with 0 blocking findings.
- Specification, quality, and full-context complexity reviews passed with 0 blocking findings.
- Non-blocking follow-ups recorded from complexity review: (1) share pure StoredRelationship row-mutation helpers between relation.ts and supergraph-links.ts if row transition rules change; (2) export Groma Relationships profile constant from okf-profile.ts; (3) consider web routing when editing an actor-to-component relationship authored inside a child repository from the superproject root map.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Replaced coarse external-to-system stitching on superproject maps with mounted external placeholder suppression, cross-repository component/code relationships in <superproject>/groma/relationships.md, and multi-repository flows in <superproject>/groma/flows/<id>.md. Enforced Groma's leaf-endpoint invariant so internal C4 Systems and Containers are never valid relationship endpoints, restoring flow path highlighting and 1-hop neighborhoods across repositories. Verified with bun run check (972 passing Bun tests plus Node suite), codehygiene, cold simplicity review + re-review, full-context complexity review, and live browser verification on http://127.0.0.1:4747/.
<!-- SECTION:FINAL_SUMMARY:END -->
