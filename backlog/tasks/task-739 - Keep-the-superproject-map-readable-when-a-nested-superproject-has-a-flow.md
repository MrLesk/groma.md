---
id: TASK-739
title: Keep the superproject map readable when a nested superproject has a flow
status: Done
assignee:
  - '@claude'
created_date: '2026-12-15T22:31:52Z'
updated_date: '2026-12-16T07:34:09Z'
field_updated_at:
  status: '2026-12-16T01:16:34.383Z'
  assignee: '2026-12-16T00:16:55.263Z'
  content: '2026-12-16T07:34:09.571Z'
labels: []
dependencies: []
modified_files:
  - docs/viewers/web/index.md
  - groma/systems/groma-md/containers/cli/components/architecture-view-model.md
  - src/architecture-model.ts
  - src/authoring.ts
  - src/flow-model.ts
  - src/history/snapshots.ts
  - src/history/supergraph-history.ts
  - src/lint-drift.ts
  - src/plain-world.ts
  - src/project-discovery.ts
  - src/supergraph-authoring.ts
  - src/supergraph-flows.ts
  - src/supergraph-id.ts
  - src/supergraph-links.ts
  - src/supergraph.ts
  - src/view-host.ts
  - src/viewers/web/export.ts
  - src/viewers/web/map-session.ts
  - src/viewers/web/supergraph-routes.ts
  - src/viewers/web/workspace/server.ts
  - test-bun/helpers.ts
  - test-bun/nested-superproject-writes.test.ts
  - test-bun/plain-view.test.ts
  - test-bun/web-workspace.test.ts
  - src/supergraph-row-blockers.ts
type: bug
ordinal: 772000
workflow_history:
  - at: '2026-12-15T22:31:52Z'
    status: To Do
  - at: '2026-12-16T00:16:55Z'
    from: To Do
    status: In Progress
  - at: '2026-12-16T00:37:18Z'
    checked: {ac: [1, 2, 3, 4], dod: [1, 2, 3, 4]}
  - at: '2026-12-16T00:37:25Z'
    from: In Progress
    status: Done
  - at: '2026-12-16T01:12:45Z'
    from: Done
    status: In Progress
  - at: '2026-12-16T01:16:34Z'
    from: In Progress
    status: Done
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
A flow saved in a mid-level superproject, such as commerce mounting storefront-web and checkout-api, works inside that project but breaks its parent. `groma view --plain`, `groma view <id> --plain` and `groma export` at the root fail with "step endpoint does not resolve to an element". The parent resolves the nested project's flow against that project's own elements only. Nested superprojects and their multi-repository flows are documented as supported.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 With a flow saved in a nested superproject, `groma view --plain`, element and flow views and `groma export` at the root succeed.
- [x] #2 The root map lists that flow, qualified by the nested project's key, with its steps.
- [x] #3 The nested superproject's own map shows the flow as before.
- [x] #4 A flow whose step truly does not resolve still fails as today.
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
1. Rule: every superproject in the opened tree contributes its relationships.md rows and flows/ to the combined map: the opened root and, at any depth, every mounted project whose config lists projects of its own, with or without its own bundle. Its links resolve relative to its own folder against the combined link index. Its flows carry its project key (`commerce::checkout`, file `commerce/groma/flows/checkout.md`) through qualifyFlow, the one place that names a flow after the project that stores it, for bundle flows and superproject flows alike. A flow stored in a mounted project that steps onto an element the combined map hides (an external system whose project it mounts) is left out, as its relationships are; that project's own map still shows it. The opened root's own flows stay strict.
2. src/project-discovery.ts: `mountsProjects` on each mounted project (the children list cannot tell: a shared checkout is listed under one parent). ProjectTree.recordProjects lists the projects whose records the combined map reads (a bundle, superproject records, or both); findRecordProject(tree, key) turns a key from the combined map (an element ID's key or a file path's first segment) into that project. architectureProjects is the subset with a bundle, used only to scan, lint and load slices. The project switcher and revision tuples keep using allProjects, because they address every mounted project, including a leaf repository without Groma records.
3. Reads, watches, assets, export and history go through findRecordProject or recordProjects: plain-world (Markdown view of a qualified record), resolveSliceRoot and resolveSupergraphSliceRevision, history snapshots, supergraph-routes (source reads, relation endpoints), workspace/server (declared externals), the web map and terminal map watch lists, web and export asset roots.
4. src/supergraph-links.ts: readSuperprojectRows reads one superproject's rows (LoadedSuperproject); the link index also records hidden elements; readingSuperproject names a nested superproject's file with its key in errors (ArchitectureModelError keeps `detail`). sliceQualifiedFile (supergraph-id.ts) is the one rule for a project's file path on the combined map. writeSuperprojectRelation writes one row in a SuperprojectWriteTarget's relationships.md, under that folder's lock, with the target's own map: the elements of the projects that superproject mounts, so its links never name another project and an actor links a document its own map reads. A new endpoint that the combined map has but the nested superproject's map lacks would only take the row away, so the flows that step over the row refuse first ("cannot change relationship: used by flows ..."), as for any edit. Otherwise the refusal names the file that stores the row and only commands: `groma --in <key> remove relation <source> <target>` when that command may remove the row (a draft, stale or virtual-component row), then `groma add relation` at the outer root; for any other row, `groma add relation` at the outer root, and that the old row stays in <key>'s map because no command removes a current authored relationship. src/supergraph-row-blockers.ts holds the two rules these writes ask before changing the file: the flows that need a row, and the `groma remove relation` rule. An endpoint unknown on both maps stays "unknown".
5. src/flow-model.ts: FlowResolutionModel.hidden and touchesHiddenElement, the one rule for hidden steps, used by bundle flows (composeSliceFlowsAndGroups) and nested superproject flows (loadSuperprojectFlows resolves hidden elements for keys other than root).
6. src/supergraph.ts composes the map: composeSupergraph reads every superproject, opened root first, composes their rows (distinctConnections lists a row stored at two levels once) and loads their flows. src/supergraph-authoring.ts prepares writes: superprojectStoringRow returns the write target for a row (the first superproject storing an authored copy, which the map shows over a derived one, else the first storing a derived copy, else the opened root), with the nested superproject's own map built from its own project tree (ownMapOf); flowsDependingOn({ project } | { superproject }) protects every superproject's flows. Review of stale rows stays the opened root's own.
7. Writes: changeRelation and acceptThing (CLI and web relationship pane) write a row in the superproject that stores it. The web routes a qualified key to findRecordProject(tree, key).root and refuses an unknown key instead of writing a local ID into the opened root.
8. Docs: docs/viewers/web/index.md.
9. Tests: test-bun/plain-view.test.ts (three-level tree: nested flows and rows at the root, a flow onto a hidden external left out, the nested map unchanged, a broken step still fails and names its project), test-bun/web-workspace.test.ts (web flow and relationship edits land in the nested superproject without a bundle, never in the outer root's same-named flow; an edit there refreshes the outer map) and test-bun/nested-superproject-writes.test.ts (outer-root edits keep a nested superproject's rows on its own map; an edit changes the authored copy over a derived copy).
10. bun run check, codehygiene, hand checks on a fresh playground copy for the CLI, the browser map and the terminal map.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Reproduced on a copy of the playground: `groma add flow 'Mid paths'` in commerce succeeded and commerce listed it, then at the root `groma view --plain`, `groma view complete-a-storefront-purchase --plain` and `groma export` failed with "groma/flows/mid-paths.md: step endpoint does not resolve to an element: ../../storefront-web/groma/.../cartdrawer.md". Cause: loadSlice resolved a mounted superproject's flows against its own elements, and a mounted superproject without a bundle was never read, so its flows were silently missing.

Deviation from the scoping notes' smallest fix (flows only): nested superprojects' relationships.md rows are composed too. Evidence: with the root's copy of the storefront -> checkout row removed (the realistic case, where the row is stored only in commerce), a flows-only variant made the root fail with "storefront-web::checkout-client -> checkout-api::orders-handler must resolve exactly one directed relationship (found 0)". The playground root stores a copy of commerce's row, so the combined map lists a row stored at two levels once (opened root's copy first); without that, `groma view storefront-web/src/api/checkout-client.ts --plain` at the root printed the row twice.

Routine choices: `mountsProjects` on MountedProject instead of `children.length`, which misses a superproject whose only mounted project was already listed under another parent (shared checkout). Stale-row review at the root stays the opened root's own: its repair routes by project key to relation.ts, which would not edit a nested relationships.md. flowsDependingOn now protects nested superprojects' flows from writes at the outer root.

Verification: the new test in test-bun/plain-view.test.ts fails on the original source with the reproduced "step endpoint does not resolve to an element" and passes with the change; its duplicate-row assertion fails without distinctConnections. Playground copy (root without its copy of the row, and the original layout): root `groma view --plain` lists commerce::mid-paths; `groma view commerce::mid-paths --plain` prints 2 numbered steps with root IDs; `groma view commerce::mid-paths` prints the Markdown; `groma view storefront-web::cartdrawer --plain` works; the root flow still prints its 8 steps; `groma export` exits 0 and the snapshot contains commerce::mid-paths; commerce's own `groma view --plain` lists mid-paths unqualified as before. Browser map (groma web --no-scan on port 6739, stopped by its PID): root world.json lists commerce::mid-paths with 0 unresolved steps, ?flow=commerce::mid-paths lights 2 routes, /projects/commerce/?flow=mid-paths lights 2 routes, no console errors. Terminal map (tui-test, 140x40) at the root opens with "2 flows" and lists Mid paths in the details. `groma scan` caused no groma/ change.

Cold simplicity review: nothing blocking. Applied: comment and test for the duplicate-row rule, readSuperproject renamed readSuperprojectRows, validateAndSaveSuperFlow reuses readSuperprojectFlowDocuments, clearer names in composeSupergraph and flowsDependingOn.

Not covered (follow-ups, not done): writes at the outer root to a row stored only in a nested superproject edit the outer root's relationships.md and fail with "does not relate"; the outer web map watches architecture bundles only, so edits in a nested superproject without a bundle reach it on the next refresh; web flow edits of a nested superproject without a bundle route to the outer root.

The three follow-ups above come from reading the code; I did not try them.

Rebased onto origin/main 676caca5 (TASK-741); the docs/viewers/web/index.md hunks merged without conflict. bun run check after the rebase passed: Biome lint with 2 existing warnings in other files, types, 29 Node tests, 1012 Bun tests pass, 67 skip, 0 fail. codehygiene: no findings in the changed lines (only formatRelative in src/project-discovery.ts and addSuperprojectFlow lines in src/supergraph-flows.ts, both unchanged).

Second round, after the coordinator's cold review (scratchpad review-TASK-739.md). Rebased onto origin/main e15ebebd (TASK-734); docs/viewers/web/index.md merged without conflict.

Fixed, each reproduced first on a fresh playground copy:
1. AC1 gap: a commerce flow stepping onto checkout-api::identity-service (hidden at Orbit, which mounts platform/identity-service) made Orbit's view --plain, flow views and export fail with "step endpoint does not resolve to an element" and /world.json return 500. Now the link index records hidden elements, a nested superproject's flows resolve them, and touchesHiddenElement (flow-model.ts), shared with bundle flows, leaves that flow out. Orbit: view --plain, flow view and export exit 0, world.json 200, the flow is absent; commerce's map lists it.
2. Web flow edits: a qualified key now routes to recordProject(tree, key).root. With commerce without a bundle and Orbit holding its own mid-paths, POST /edit {"id":"commerce::mid-paths","addTags":"payments"} answered {"id":"commerce::mid-paths"} and tagged only commerce/groma/flows/mid-paths.md. An unknown key answers 400 "Unknown project" and writes nothing.
3. Rows stored only in a nested superproject: edit, removal and acceptance write in the superproject that stores the row (opened root first). At Orbit without its copy, `groma edit relation storefront-web/src/api/checkout-client.ts checkout-api/src/routes/orders-handler.ts --description ...` changed only commerce/groma/relationships.md; `groma remove relation` reached commerce's row and was refused because flows complete-a-storefront-purchase, mid-paths and commerce::mid-paths use it; the web relationship pane edit also landed in commerce. With Orbit's own copy present, the edit changed Orbit's copy.
4. Live refresh: the web map and the terminal map now watch every record project. With commerce without a bundle, `groma edit mid-paths --title` in commerce and a hand edit each raised Orbit's world.json generation with the new title; the terminal map (own tmux server, stopped by PID) repainted the new title.
5. One list: recordProjects and recordProject() replace the architectureProjects lookups for keys and roots in reads, writes, watches, assets, export and history; architectureProjects remains only for scanning, linting and slice loading.
6. Errors about a nested superproject's records name the file with its key, such as "commerce/groma/flows/hand-over-work.md: step endpoint does not resolve to an element".

Tests: the extended plain-view test and the new web-workspace test fail on the first-round commit (flow onto a hidden external, tag edit landing in the wrong flow). Targeted reverts also fail them: the old watch list (timeout), the old row routing ("does not relate"), the old error name (missing commerce/ prefix).

Follow-up, not changed (coordinator's ruling): an outer-root flow can be authored over a row that only commerce stores, and a later edit of that row from commerce's own map does not know the parent flow. Leaf projects already behave this way.
Also not changed: `groma lint` and `groma scan` at the outer root still review only bundle projects and the opened root's rows; `groma edit commerce::mid-paths` by CLI at the outer root answers unknown id, as for any qualified ID (`--in commerce` works).

Second round checks: bun run check passed (Biome: 2 existing warnings, both in files this task does not touch; types; 29 Node tests; 1018 Bun tests pass, 67 skip, 0 fail). codehygiene: one dense line in src/authoring.ts split; no other finding in changed lines. Files stay under 500 lines (src/supergraph.ts 476, src/supergraph-links.ts 465, test-bun/web-workspace.test.ts 483). Every server and process started for the hand checks was stopped by its PID (groma web on port 27739, the terminal map in a tmux server of its own).

Third round, after the coordinator's review of the second round. origin/main was still e15ebebd, so no rebase was needed.

1. Regression fixed: at the outer root, `groma edit relation storefront-web/src/components/ProductCatalog.tsx checkout-api/src/services/pricing-engine.ts --new-target identity-service/src/auth/session-authenticator.ts` for a row stored only in commerce wrote ../../platform/identity-service/... into commerce/groma/relationships.md. The cause was wider than the new endpoints: every write into a nested superproject used the outer map's whole link index. That also relinked rows the edit did not ask to change. Reproduced: a description-only edit at the outer root of a commerce row from actor requester relinked requester to the outer root's own actor document (../../groma/actors/requester.md), and commerce's own map then dropped the row. Now a write into a nested superproject's relationships.md reads and rewrites the file with that superproject's own map (ownMapOf: the slices of its own project tree, with the externals that map hides), so its links can only name projects it mounts. The combined map still reads every superproject's rows against the combined link index. A new endpoint that is on the combined map but not on that map is refused with: "commerce stores this relationship in commerce/groma/relationships.md, and its map shows only the projects it mounts, not identity-service/src/auth/session-authenticator.ts. Remove the row from that file, then add the relationship here with: groma add relation <source> <new target> --description <text> --technology <text>". No command removes a current row between live files (`groma remove relation` refuses it), so the message points to the file. An endpoint unknown on both maps still answers "unknown target".
2. recordProject renamed findRecordProject. Its doc now covers only keys from the combined map (element IDs and file path prefixes) and says why the project switcher (/projects/<key>/) and revision tuples use allProjects. The allProjects doc names both.
3. The root-or-prefix file rule now goes through sliceQualifiedFile in src/supergraph-links.ts (link index display paths), src/supergraph.ts (element code, slice connection endpoints, findings) and the stale-endpoint display. History's code listings keep their own rule, because there an undefined key, not `root`, means the opened root.
4. Derived rows: a superproject's relationships.md can hold them, but only by hand. Groma never writes one there: scans read and write element documents only (architecture-reader.ts drops the root documents index.md, project.md and relationships.md; relationship-inference.ts places derived rows in the source owner's document), and writeSuperprojectRelation writes every row it adds or edits as authored. But readStoredSuperRows reuses storedRelationships, which accepts a "Derived relationships" section in any document. So superprojectStoringRow now prefers the first superproject storing an authored copy, the copy summarizeConnections shows, and only then a derived copy.

Structure: the authoring context moved from src/supergraph.ts to src/supergraph-authoring.ts (supergraph.ts was at 500 lines); resolveExternalVisibility indexes slices by identity itself so ownMapOf can reuse it. displaySuperEndpoint moved to src/lint-drift.ts, its only user, to keep src/supergraph-links.ts under 500 lines. The scan made src/supergraph-authoring.ts a stand-alone component; it was moved into the cli container and combined into architecture-view-model, which owns the other supergraph files. mountProjects moved to test-bun/helpers.ts for the plain-view test and the new test.

Tests: test-bun/nested-superproject-writes.test.ts. Both tests fail on the second-round commit 8113e976 (actor row dropped from commerce's map; the edit landed in the outer root's derived copy). With the actor check removed, the repoint check alone fails there too ("Received promise that resolved"). Hand checks on a fresh playground copy: the coordinator's command at the outer root exits 1 with the message above and leaves commerce/groma/relationships.md unchanged; a description edit and a repoint inside commerce at the outer root change only that row; `groma lint` in commerce reports no stale relationship; following the message (row removed by hand, then `groma add relation` at the outer root) writes the outer root's file and `groma view ProductCatalog.tsx --plain` lists the row. POST /edit on the in-process web map session answers 400 with the same message and writes nothing. No server was started.

Fourth round, after the coordinator's check of the third round (origin/main still e15ebebd).

1. Regression fixed, the flow check comes first again: the off-map refusal ran before the flow check, so a repoint at the outer root of a commerce row that a commerce flow steps over answered with advice to remove the row by hand, and following it left `groma view --plain` failing at both levels. Now the edit first asks which active flows need the row once it leaves this map (the rows without the current one), and refuses with "cannot change relationship: used by flows commerce::price-lookup", as the guides promise. Hand check on a fresh playground copy: `groma --in commerce add relation storefront-web/src/components/ProductCatalog.tsx checkout-api/src/services/pricing-engine.ts`, `groma --in commerce add flow 'Price lookup'` over it, then at the outer root `groma edit relation storefront-web/src/components/ProductCatalog.tsx checkout-api/src/services/pricing-engine.ts --new-target identity-service/src/auth/session-authenticator.ts` exits 1 with that message; the row stays; `groma view commerce::price-lookup --plain` and `groma --in commerce view price-lookup --plain` both print the flow.
2. The refusal no longer tells anyone to edit an architecture file. When `groma remove relation` may remove the row (draft, stale or virtual-component row) it names `groma --in commerce remove relation <source> <target>`, then `groma add relation` at the outer root. Otherwise it says the new relationship can be added at the outer root with `groma add relation ...`, and that the old row stays in commerce's map because Groma has no command that removes a current authored relationship. Hand check: a draft row CartDrawer.tsx -> pricing-engine.ts in commerce; the outer repoint names `groma --in commerce remove relation storefront-web/src/components/CartDrawer.tsx checkout-api/src/services/pricing-engine.ts`; that command exits 0 and removes the row; the advised `groma add relation` at the outer root exits 0; `groma view --plain` at the root and in commerce exit 0. Without the flow, the stable ProductCatalog row gets the second message.

Structure: src/supergraph-links.ts went over 500 lines, so the two rules the edit and remove writes ask before changing a superproject's relationships.md moved to src/supergraph-row-blockers.ts: flowsNeedingRow (the former remainingEdgeFlowBlockers, now given the row instead of its owners) and superRowRemovalBlocker (the removal rule applyRemovedSuperRows used inline). The scan made the file a stand-alone component; it was moved into the cli container and combined into architecture-view-model, like the other supergraph files.

Tests: test-bun/nested-superproject-writes.test.ts adds a commerce flow over the row and expects "used by flows commerce::hand-over" for the repoint, and a new test checks that the refusal for a draft row names `groma --in commerce remove relation front/src/worker.ts back/src/entry.ts` and that this removal works. Both fail on the third-round commit 8c674609 (each received the old "Remove the row from that file" message) and pass now.

Verified the final correction with nested write tests. Suggested removal commands now use the nested map's endpoints even when the caller supplied outer paths.

Final review found that a nested project can use different keys when opened on its own. The move guidance now gives a remove command for the map already open, where those keys are valid. The outer command routes to the nested file. All three nested write tests passed, including both spelling forms, plus TypeScript, lint and hygiene.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
A flow or row saved in a nested superproject no longer breaks or misleads the outer map, at any depth. Every superproject in the opened tree (the opened root and any mounted project that mounts projects, with or without a bundle) contributes its relationships.md rows and flows/ to the combined map, named by its project key through qualifyFlow. A nested flow that steps onto an external system the outer map hides is left out by the same rule as bundle flows (touchesHiddenElement); its own map still shows it. Errors about a nested superproject's file name it with its key. ProjectTree.recordProjects with findRecordProject(tree, key) turns a combined-map key into a folder for reads, writes, watches, assets, export and history, so web flow edits reach the nested superproject that stores the flow, and the web and terminal maps refresh after edits in a nested superproject without a bundle. Relationship edits, removals and acceptances at the outer root change the superproject that stores the row (its authored copy over a hand-written derived copy) and write it with that superproject's own map, so its links stay on its own map; a repoint onto a project it does not mount is refused, first by the flows that step over the row, otherwise with commands only: `groma --in <key> remove relation` where that command may remove the row, and `groma add relation` at the outer root. Verified by tests in test-bun/plain-view.test.ts, test-bun/web-workspace.test.ts and test-bun/nested-superproject-writes.test.ts (each fails on the code before its round), bun run check, and hand checks on fresh playground copies. Follow-up kept: an outer-root flow authored over a row that only a nested superproject stores is unknown to that row's later edits from the nested map, as with leaf projects.
<!-- SECTION:FINAL_SUMMARY:END -->
