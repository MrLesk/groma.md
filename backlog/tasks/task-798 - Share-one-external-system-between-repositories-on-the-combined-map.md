---
id: TASK-798
title: Share one external system between repositories on the combined map
status: In Progress
assignee:
  - dmytroDragan
created_date: '2027-01-01 22:33'
updated_date: '2027-01-02 00:17'
labels: []
dependencies: []
modified_files:
  - test-bun/shared-external-systems.test.ts
  - test-bun/nested-superproject-writes.test.ts
  - src/supergraph.ts
  - src/supergraph-links.ts
  - src/supergraph-flows.ts
  - src/flow-model.ts
  - src/supergraph-drafts.ts
  - src/supergraph-row-blockers.ts
  - src/supergraph-authoring.ts
  - src/relation.ts
  - src/authoring.ts
  - docs/viewers/web/index.md
  - src/write-commands.ts
  - src/supergraph-id.ts
  - src/viewers/web/supergraph-routes.ts
  - src/viewers/web/map-session.ts
  - test-bun/superproject-web-routes.test.ts
  - test-bun/draft-pages.test.ts
  - src/viewers/web/authoring.ts
  - src/viewers/web/organisms/relationship-details.ts
  - src/types.ts
ordinal: 809000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Let groma.project name an external system in another mounted project (for example ../orders#payment-gateway), so the combined map shows that system once with both repositories' relationships and flow steps. Also make edits from an outer map check each nested superproject's flows on the map that stores them. Implements https://github.com/MrLesk/groma.md/issues/317. Plan: /opt/cursor/artifacts/plans/share_external_systems_6795e285.plan.md
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 A groma.project reference to an external system in another mounted project shows one box on the combined map, with both repositories' relationships and flow steps moved to the shown ID
- [x] #2 Stored connection ends keep their own IDs so Edit and Remove still find the stored row; drafts keep their own part IDs
- [x] #3 A relationship or flow step that would become a self-link is left out; a replaced system never goes into suppressed
- [x] #4 Superproject rows and flows that name a replaced system load strictly and remain editable
- [x] #5 An edit from an outer map is checked against each nested superproject's flows on that superproject's own map, and refuses with the flow named when it would break one
- [x] #6 Docs for the web map and the --project help texts describe the optional #system-id reference
- [ ] #7 bun run check passes
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 Acceptance criteria have objective verification evidence.
- [ ] #2 Relevant checks pass and changes remain task-scoped.
- [x] #3 Public contracts or documentation are updated when behavior changes.
- [x] #4 Implementation Plan reflects the final approach; correction history and verification are recorded in Implementation Notes.
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Write tests for the combined-map alias, superproject rows, web edit, project edit checks, self-link, and nested own-map flow checks; confirm new-behavior cases fail.
2. Add replacedBy (external-system visibility) to src/supergraph.ts and move relationship and flow ends to the shown system.
3. Apply replacedBy to superproject rows, flows and drafts in supergraph-links, supergraph-flows, supergraph-drafts and flow-model.
4. Check each superproject's flows on its own map in supergraph-authoring and the row blockers, relation and authoring.
5. Update docs/viewers/web/index.md and the --project help texts.
6. Run bun run check, the issue script, the web edit check, codehygiene, and the cold simplicity and full-context reviews.
7. Commit, push feat/317-shared-external-systems, open the PR.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Correction to the plan: a nested superproject's flows are checked on the map that superproject shows (built once per write, from the combined slices), not on the outer combined map. Drafts apply replaced ends once after composition; an arrow that the replacement joins into one system is left out (same rule as flows). Evidence: test-bun/shared-external-systems.test.ts (7 tests) and test-bun/nested-superproject-writes.test.ts (4 tests) pass; on the pre-change HEAD, 7 of these 11 fail and the 4 guard tests pass. The issue 317 example with this CLI gives the expected combined map and lint is clean; a web-equivalent edit through writes changes only billing's refund.md. bun run check: Biome warnings 4 (same as baseline), TypeScript clean, Node suite 26/26, bun suite 15 failures that are environment-only (swiftc missing, Java release 25 unsupported, one submodule history timeout); the same 15 fail on the baseline. AC 7 is therefore not checked.

Remove: the test removes nothing, since a live relationship is refused by the existing rule. It checks that the command finds the stored row through the shared ID and refuses it, and that the file is unchanged. It passes on the pre-change HEAD too, so it is a regression guard.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
On the combined map, an external system with `groma.project: ../orders#payment-gateway` points to the external system declared in the mounted Orders project. Groma shows the target once, using its metadata, and reattaches relationships and flow steps from both projects to it. The original OKF Markdown documents stay separate and unchanged, each individual map keeps its own system, and no new C4 element is created. Folder-only and internal-system references keep their existing behavior: a mounted internal system hides the placeholder and its edges. Groma does not follow chains: a target with its own `groma.project` is not shared. The combined map omits links whose ends collapse to one system, and omits any flow with such a step.

Each relationship keeps its original endpoint IDs and the owner of the stored row. The web pane sends that owner explicitly so Edit and Remove address the intended Markdown file; requests without an owner still infer it from the endpoints. Before an outer-map write, each nested superproject checks its flows against its own map. If the write would break a flow, Groma refuses it and names the flow.

Verification: 30 focused tests passed across shared systems, nested writes, web routes, and drafts. The issue 317 CLI example showed the expected combined map, and a web-equivalent edit changed only Billing’s `refund.md`. The full `bun run check` did not pass: it had the same 15 failures as the baseline (missing Swift compiler, unsupported Java release 25, and a submodule-history timeout). AC 7 remains unchecked.

PR: [#2](https://github.com/dmytroDragan/groma.md/pull/2) (`feat/317-shared-external-systems`), superseding the closed [#1](https://github.com/dmytroDragan/groma.md/pull/1) (`cursor/feat-317-shared-external-systems-bab1`).
<!-- SECTION:FINAL_SUMMARY:END -->
