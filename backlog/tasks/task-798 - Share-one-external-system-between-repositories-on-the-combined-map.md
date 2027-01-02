---
id: TASK-798
title: Share one external system between repositories on the combined map
status: In Progress
assignee:
  - '@dmytroDragan'
  - '@codex'
created_date: '2027-01-01T22:33:00Z'
updated_date: '2027-01-02T14:54:44Z'
field_updated_at:
  assignee: '2027-01-02T14:25:38.347Z'
  content: '2027-01-02T14:54:44.690Z'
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
ordinal: 809000
workflow_history:
  - at: '2027-01-02T14:54:44Z'
    checked: {ac: [7, 8], dod: [2]}
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Let a combined map show a single external system when one project explicitly references the system declared in another. Preserve local Markdown, connections and flows on each project's own map. See [#317](https://github.com/MrLesk/groma.md/issues/317) and [#318](https://github.com/MrLesk/groma.md/pull/318).
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 A groma.project reference to an external system in another mounted project shows one box on the combined map, with both repositories' relationships and flow steps moved to the shown ID
- [x] #2 Stored connection ends keep their own IDs so Edit and Remove still find the stored row; drafts keep their own part IDs
- [x] #3 A relationship or flow step that would become a self-link is left out; a replaced system never goes into suppressed
- [x] #4 Superproject rows and flows that name a replaced system load strictly and remain editable
- [x] #5 An edit from an outer map is checked against each nested superproject's flows on that superproject's own map, and refuses with the flow named when it would break one
- [x] #6 Docs for the web map and the --project help texts describe the optional #system-id reference
- [x] #7 bun run check passes
- [x] #8 A saved superproject draft can be submitted again after sharing an external system. A flow over an existing connection reaches the shared system on the map and its Markdown link keeps the original target.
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
1. Resolve an explicit folder#external-id against the mounted projects once per map. Keep each project's OKF links and C4 external system as stored. The referenced document supplies the shared system's details.
2. Resolve both ends of a connection in one place for relationships, flow steps, draft display and validation, and edit checks. Keep the owner and original endpoints on live and stale rows so web edits and repairs address the same document. Check nested flows on the map that owns them.
3. Exercise the Markdown contract and the draft guide's whole-page edit in test-bun/draft-pages.test.ts. Declaring every step in the draft masked a false refusal after sharing. Save a draft over an existing connection, share the target, then submit the same page. Check its displayed step and stored link. Criteria 3 and 8 also apply when sharing hides a step between the two gateways. A planned arrow alone hid this refusal in the test. Use a stored handover in one direction and a planned one in the other, then verify the saved page still works and neither collapsed step appears.
4. Use the existing nested write example for criterion 5. A wording edit alone missed an invalid repoint that a second row on the parent map concealed. Check that the refused edit leaves the row intact and that a wording edit still reaches the right document.
5. Verify the web guide's edit and Broken links flows. Use the selected row's owner when a project and superproject store the same pair. The old repair example used a local replacement, masking a lost folder prefix. Send the same qualified paths as the pane and also check a project named src with files under src/ through the web session.
6. Verify both gateway owners from [#317](https://github.com/MrLesk/groma.md/issues/317), the CLI help and the web guide. Run bun run check and review the result.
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
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Billing can point its local gateway at `../orders#payment-gateway`. The combined map shows Orders’ gateway once, with charges and refunds reaching it. Matching IDs alone stay separate. Each standalone map and the original Markdown links stay intact.

The map resolves the ends of each arrow. Edits and repairs use the owner and endpoints of the stored row. A nested flow can rely only on connections visible on its own map.

The draft resubmission, nested edit and link repair examples pass, as does `bun run check`. See [#318](https://github.com/MrLesk/groma.md/pull/318) for review.
<!-- SECTION:FINAL_SUMMARY:END -->
