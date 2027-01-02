---
id: TASK-798
title: Share one external system between repositories on the combined map
status: Done
assignee:
  - '@dmytroDragan'
  - '@codex'
created_date: '2027-01-01T22:33:00Z'
updated_date: '2027-01-02T16:54:42Z'
field_updated_at:
  assignee: '2027-01-02T14:25:38.347Z'
  content: '2027-01-02T16:54:42.589Z'
  status: '2027-01-02T16:54:42.589Z'
labels: []
dependencies: []
references:
  - src/supergraph-id.ts
  - src/supergraph-drafts.ts
  - src/supergraph-authoring.ts
  - test-bun/draft-pages.test.ts
  - src/lint-drift.ts
  - src/viewers/web/review/repair.ts
  - test-bun/reconcile-drift.test.ts
  - src/supergraph.ts
  - src/supergraph-links.ts
  - src/project-cli.ts
  - src/architecture-model.ts
  - src/viewers/web/workspace/server.ts
  - test-bun/shared-external-systems.test.ts
  - test-bun/web-workspace.test.ts
  - test-bun/plain-view.test.ts
  - docs/component-markdown.md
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
  - src/lint-drift.ts
  - src/viewers/web/review/repair.ts
  - test-bun/reconcile-drift.test.ts
  - groma/systems/groma-md/containers/cli/components/architecture-view-model.md
  - test-bun/web-workspace.test.ts
  - test-bun/plain-view.test.ts
  - src/architecture-markdown.ts
  - src/relationship-markdown.ts
  - src/relationship-storage.ts
  - src/system-mappings.ts
  - src/core.ts
  - src/project-cli.ts
  - src/architecture-model.ts
  - src/annotate.ts
  - src/add.ts
  - src/edit.ts
  - src/markdown-emitter.ts
  - src/authoring-conflict.ts
  - src/viewers/web/organisms/details.ts
  - src/viewers/web/organisms/record-rows.ts
  - src/viewers/web/workspace/server.ts
  - src/viewers/web/workspace/mount.ts
  - src/viewers/web/payload.ts
  - src/viewers/web/page.ts
  - docs/component-markdown.md
  - docs/product-model.md
  - docs/agent-instructions/relationships.md
  - README.md
  - docs/index.md
  - docs/config.md
  - groma/systems/groma-md/components/system-mappings.md
  - groma/systems/groma-md/containers/cli/components/system-mappings.md
ordinal: 809000
workflow_history:
  - at: '2027-01-02T14:54:44Z'
    checked: {ac: [7, 8], dod: [2]}
  - at: '2027-01-02T16:11:38Z'
    unchecked: {dod: [1, 2, 3, 4]}
  - at: '2027-01-02T16:39:08Z'
    checked: {ac: [1, 2, 3, 4, 5, 6, 7], dod: [1, 2, 3, 4]}
  - at: '2027-01-02T16:54:42Z'
    from: In Progress
    status: Done
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
A superproject author can make one external ID resolve to a system on that combined map without changing any child. Keep each project's architecture independent. See [#317](https://github.com/MrLesk/groma.md/issues/317) and [#318](https://github.com/MrLesk/groma.md/pull/318).
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 One row per local external ID in the superproject's relationships.md maps all matching external declarations on that map to one linked C4 system. Equal IDs without a mapping stay separate.
- [x] #2 An external target supplies one box and keeps incoming and outgoing arrows and flow steps. A mapped internal target hides the placeholders and coarse connections. Explicit component relationships remain.
- [x] #3 Mappings only affect the declaring map. The target can belong to the superproject or a mounted project. Its own declaration stays visible. Creating, changing and removing a mapping leaves other rows and child repositories intact.
- [x] #4 Project map and unmap commands maintain the Markdown through Groma. Remove groma.project, the --project option on add and edit, the path field and the standalone linked-checkout route.
- [x] #5 Combined edits and repairs retain original endpoints and the stored row's owner. An edit that breaks a nested flow on its own map names the flow and leaves the row intact.
- [x] #6 Drafts retain their original parts and links. Pages saved before sharing can be resubmitted. An arrow whose ends coincide after sharing and a flow that loses a step are omitted from the combined map.
- [x] #7 The Markdown contract, project and web guides explain the mapping table and the two kinds of targets. bun run check passes.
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
1. Give the superproject one System mappings table in relationships.md. The External ID is local to each declaration. Represents links to an existing C4 system with an ordinary Markdown link. The table describes identity in this composition, adds no C4 element or interaction, and requires no knowledge of the parent in any child.
2. Resolve each table against the declaring map's existing document index. Apply it when projecting external systems, arrows, flows and drafts. Retain the original connections for edits and evaluate each nested flow on its own map. Use the existing protected write path for project map and unmap. Remove the child path option, storage, standalone navigation and obsolete UI.
3. The 19 consumers example requires a single row to match many projects and to leave the representative intact. The old tests only linked one child. Exercise a repeated ID with and without a mapping, including removal and a target in the superproject. Verify the 19-consumer case through the CLI against snapshots of the child files.
4. The Markdown contract requires links and interactions to coexist. A reader and writer using the same wrong format could agree, or one write could erase the other section. Load the approved two-column table in the combined map test and exercise both write orders. Check ordinary element links and directions rather than surrounding prose.
5. The existing nested and web cases only cover child paths. Move their setup to the owning superproject and verify that an internal mapping hides coarse edges without leaking into a child map. Keep coverage of stored row ownership, nested edits, repairs and draft resubmission. Run focused checks, both simplicity reviews, bun run check, and inspect the architecture changes before pushing to #318.
6. The pane must edit the original endpoint even when the map draws a shared gateway. The test with the same row in two repositories proves its owner but could miss a rewritten target. Move the endpoint assertion there and remove the duplicate request that omitted the owner the pane always sends.
7. Reproduced a flow over a shared target that made the entire parent map fail when that parent had no mapping. The declaring map alone owns its mapping and an incomplete flow stays off other maps. Extend the nested flow example to cover a flow saved against the shared target, which the existing internal-only example misses.
8. Removing the mapping behind a flow over the shared target left the project unreadable. The flow contract forbids removing a required interaction. Extend the existing shared-flow edit case to reject removal of its last mapping and keep the original file. A redundant mapping can still be removed.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Correction to the plan: a nested superproject's flows are checked on the map that superproject shows (built once per write, from the combined slices), not on the outer combined map. Drafts apply replaced ends once after composition; an arrow that the replacement joins into one system is left out (same rule as flows). Evidence: test-bun/shared-external-systems.test.ts (7 tests) and test-bun/nested-superproject-writes.test.ts (4 tests) pass; on the pre-change HEAD, 7 of these 11 fail and the 4 guard tests pass. The issue 317 example with this CLI gives the expected combined map and lint is clean; a web-equivalent edit through writes changes only billing's refund.md. bun run check: Biome warnings 4 (same as baseline), TypeScript clean, Node suite 26/26, bun suite 15 failures that are environment-only (swiftc missing, Java release 25 unsupported, one submodule history timeout); the same 15 fail on the baseline. AC 7 is therefore not checked.

Remove: the test removes nothing, since a live relationship is refused by the existing rule. It checks that the command finds the stored row through the shared ID and refuses it, and that the file is unchanged. It passes on the pre-change HEAD too, so it is a regression guard.

Maintainer review reproduced a rejected draft with one existing Billing refund step. The map shows Orders' gateway, but submitting the same page reports a missing connection. The same page works on the base commit. The nested write test also caught a real failure on the base when only the parent stores a second copy of the row.

The original PR passed bun run check locally with 26 Node and 1,119 Bun tests passing and 70 skipped. Extending the existing combined draft test then reproduced the missing connection error when saving the unchanged page after sharing. The test exercises the supported write and read flow.

After centralizing how the combined map resolves the two ends of a connection, all 30 focused tests passed. The CLI accepted the original stored page for both a sibling-owned and a parent-owned gateway and preserved its link. A wording edit changed the step on the shared map and retained Billing's own document in Markdown.

Cold simplicity review confirmed the separation between displayed arrows and stored rows. Use the canonical roots from project discovery, name the checks returned to authoring, and combine the repeated nested test setup. The original source of both copies remains covered.

A web removal from a mounted project named src reproduced a regression before correction. The unmodified base removed the stale link, while the candidate looked for entry.ts instead of src/entry.ts and returned 400.

The final review identified a second failure in the draft example. I reproduced it at the CLI. A live handover between the two gateways disappears from the map after sharing, and saving the original page then reports a missing connection. The row still exists in the superproject.

The web session now removes the stale row in src/ and refuses removal when process-request needs it. The nested write test confirms that a parent copy cannot hide a broken child flow. The extended draft test failed before the correction and now passes. At the CLI, both a sibling-owned gateway and a parent-owned gateway preserved the original page. A stored handover that no longer draws an arrow still saves. The missing reverse link is rejected.

All 42 focused tests passed. A temporary merge with main after #298 passed TypeScript and 31 integration tests. The full check passed with 26 Node and 1,118 Bun tests passing, 70 skipped and the same four lint warnings as the baseline. Code Hygiene flagged no changed lines. The architecture scan refreshed the CLI component's reference and added no components. It kept the saved C#, Go, Java and Rust data, with the same diagnostics as the unmodified branch.

Alex approved replacing child project paths with one superproject mapping per distinct external ID. The example has 19 consumers of one local system. Match external declarations by their IDs only when the parent explicitly maps them. Keep the PR open for review together.

The approved Markdown example produced a single Stripe with two incoming and two outgoing arrows. Opening Billing showed only its own Stripe. The 19-client CLI check used one mapping for both types of target and restored separate boxes on unmap. The 175 files under the 20 mounted projects had identical checksums afterwards. The updated focused tests first failed on the old branch, then passed here and on a temporary merge with #298. The cold review found a second row lookup, duplicate coverage and an unused parameter.

The CLI Refund example on a nested landscape failed to load from its parent with a missing billing::entry to landscape::stripe relationship. Unmapping Stripe in the landscape broke its own Refund step. A flow naming a project's external directly already works. The affected step names the representative instead.

The superproject stores each external ID once. Its link index resolves the system document and SystemMappings projects arrows, flow steps and draft connections without changing stored names. The map uses only its own choices. Opening a nested project restores its view. The approved two-row Payments and Stripe example round-tripped through the CLI. The web router showed four Stripe arrows in the parent and two in each client. The old project field and both --project options were rejected. The old linked routes served the same page as an unknown path and opened no checkout.

Both new regression cases failed before the flow fix. A nested flow can now name a target shared on its own map without breaking an enclosing map. Repeating the CLI Refund example confirmed that removing the last mapping behind a required relationship names the affected flow and leaves relationships.md byte-for-byte unchanged. The pane supplies the row's owner to the write, so the redundant owner lookup and duplicate request test are gone. The focused set passed 62 tests including the ordinary flow reader, which uses the same Markdown section and table helpers. TypeScript and the 54 combined-map cases passed on a trial merge with #298.

The specification and quality review traced project map and unmap through protected writes, record loading and projection, and followed a shared row through edit, repair and nested flow validation. The first full run passed. Code Hygiene identified one dense conditional in the changed flow reader. Split the missing-connection check and kept strict errors for invalid links. The architecture scan matched the unmodified branch after combining system-mappings with architecture-view-model. The scan used saved C#, Go, Java and Rust data and reported the pre-existing scanner session to settings link.

The final complexity review found no blocking issue. Display and edit checks now use the same rule for duplicate rows, and authoring reads each project's flow documents with their owner. All 62 focused tests and the 19-consumer CLI example passed after these simplifications. The final bun run check passed with 26 Node and 1,117 Bun tests passing, 70 skipped and the same four warnings as before. Code Hygiene reported no issues on changed lines across 43 source and test files. The temporary standalone mapping component and its path after the move are recorded for traceability. The CLI combined them into architecture-view-model. Awaiting joint review of #318.

Alex reviewed the system mappings and approved the squash merge of #318 after all eight CI jobs passed. The optional Markdown link title shows the qualified ID for CLI use. Groma resolves the target from its path.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
The superproject maps a local external ID once in relationships.md. Every matching declaration can share a linked external or step aside for an internal system. Children retain their own architecture and stored links. This replaces groma.project and standalone jumps to sibling folders. The full check and both reviews passed. One mapping covered 19 clients without changing any of the 175 mounted files. See docs/component-markdown.md#system-mappings.
<!-- SECTION:FINAL_SUMMARY:END -->
