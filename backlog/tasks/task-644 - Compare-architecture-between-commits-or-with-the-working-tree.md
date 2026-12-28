---
id: TASK-644
title: Compare architecture between commits or with the working tree
status: Done
assignee:
  - '@codex'
created_date: '2026-11-02T16:18:00Z'
updated_date: '2026-12-28T20:52:37Z'
field_updated_at:
  status: '2026-12-28T20:52:37.505Z'
  content: '2026-12-28T20:52:37.505Z'
labels: []
dependencies: []
references:
  - src/cli.ts
  - src/history/revisions.ts
  - src/history/snapshots.ts
  - src/history/comparison.ts
  - src/architecture-reader.ts
  - src/plain-world.ts
  - src/source-coverage.ts
  - docs/agent-instructions/inspect.md
  - features/view-changed.feature
  - test-bun/view-changed.test.ts
  - src/scanner/registry.ts
  - test-bun/scanner-source-watch.test.ts
  - docs/product-model.md
  - https://github.com/MrLesk/groma.md/pull/263
modified_files:
  - features/view-changed.feature
  - test-bun/view-changed.test.ts
  - src/history/revisions.ts
  - src/architecture-reader.ts
  - src/history/comparison.ts
  - src/history/snapshots.ts
  - src/plain-world.ts
  - src/cli.ts
  - src/scanner/registry.ts
  - test-bun/scanner-source-watch.test.ts
  - src/source-coverage.ts
  - docs/agent-instructions/inspect.md
  - docs/product-model.md
type: feature
ordinal: 701000
workflow_history:
  - at: '2026-12-28T20:10:37Z'
    from: Done
    status: In Progress
    unchecked: {dod: [2]}
  - at: '2026-12-28T20:37:33Z'
    from: In Progress
    status: Done
    checked: {ac: [8], dod: [2]}
  - at: '2026-12-28T20:49:48Z'
    from: Done
    status: In Progress
  - at: '2026-12-28T20:52:37Z'
    from: In Progress
    status: Done
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
A developer reviewing work needs to see which components and files changed, including edits to their saved records. Compare HEAD with the working tree by default, a chosen commit with the working tree, or two specified commits in the given order. Show the summary without running a scan or changing the checkout.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 `groma view --changed` compares HEAD with the working tree and `groma view --changed <revision>` compares that commit with the working tree; both print plain text, run no scanner and write no file.
- [x] #2 Each added, modified or removed component prints once with its id, title, status and description, followed by its changed files and each file's status; unchanged components are not listed.
- [x] #3 A component whose record changed while its files did not, for example after `groma edit`, is listed as modified.
- [x] #4 Changed files that no component owns are listed after the components, each with the reason `groma view <file>` prints for it.
- [x] #5 With no changes the command says so and exits 0; outside a Git repository, or with a revision Git cannot resolve, it prints one reason and exits 1.
- [x] #6 The output pages through the existing list window (src/list-window.ts) and supports `--count`.
- [x] #7 Tests cover a modified component, a record-only change, a new file without an owner and the no-change case, and the inspect guide documents the command.
- [x] #8 With two commit IDs, core compares the first to the second in that order. The result excludes working tree changes, including untracked files, and uses the committed records.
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
The Revision history component in core owns endpoint defaults, Git statuses and the comparison of saved component records. A C4 component keeps its meaning. The same OKF Markdown describes each version and Groma interprets the existing Code references as ownership. No new map concepts or stored metadata are required. Reuse the contributor’s component comparison, batched ownership reasons and paging. Read the selected commits’ Markdown through Git in memory. Keep the existing browser diff and scanner boundary. The original CLI tests cover zero or one commit only. Add a committed metadata edit, file additions and removals, a dirty checkout and reversed endpoints to detect accidental comparisons with the working tree or reordering. Verify an invalid second revision, count and the two-commit usage.

AC 3 includes a saved requirement or relationship even when the visible overview and source remain unchanged. The existing description edit passes through the visible summary, so it misses this omission. Extend the working-tree flow with a requirements-only edit before the first source change and check the owner. Use the same architecture model for component IDs, record paths and annotation.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
The CLI tests failed on the original unknown option. The first working comparison of 69 tracked changes made 59 Git file listings. Resolve missing owners together to avoid repeatedly listing the checkout and each scanner for a single page.

The same review now makes three Git file listings. The 30 focused tests passed, including a clean checkout, staged and unstaged changes, an edited description, unowned and ignored files, HEAD^, paging, counts and both Git errors. The inspect guide and product model describe the result.

A separate checkout showed added, modified and removed components, plus five unowned paths. The two pages reproduced all eight entries in order. The scanner's analysis function never ran. Contents and modification times stayed unchanged for all 53 files, including the Git index and outdated agent instructions.

With npm 11 and an isolated test home, bun run check passed (29 Node, 1,030 Bun, 67 skipped). Codehygiene flagged no changed lines. The map scan matched the baseline and changed no records. Both scans kept saved C#, Go, Java and Rust data because their workers were absent, and reported the same unresolved relationship.

The core revision history code resolves both endpoints and reads committed Markdown through Git without checking out source. Verified HEAD, one commit, two in either order, identical endpoints, staged and untracked files, ignored files, changed records, counts, pagination and errors. A requirements-only record edit first produced No changes. The regression now passes because the owner is identified by its saved record path. Checked that a nested system named assets is read normally. The two real main revisions returned 41 changes in each direction and 0 against the same commit, and three arguments failed with one reason. Five focused tests passed with 44 assertions. The full bun run check passed (1,106 Bun tests passed, 60 skipped). Readability and both simplicity reviews are complete.

Windows checked out the Markdown fixture with CRLF. The requirements-only test looked for an LF immediately after the heading and never wrote its edit. Reproduced the failing No changes result with a separate CRLF fixture and core.autocrlf enabled. Match the heading alone so the same scenario runs on both checkouts.

The three CLI tests passed with 37 assertions in each of the LF and CRLF checkouts. The repository check passed again with 1,106 Bun tests and 60 conditional skips. The corrected test still exercises a requirements-only edit before any source changes. The implementation and assertions are unchanged.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Core compares a chosen commit or HEAD with the working tree, or two commits in order. The CLI lists each changed owner once, including edits to the record alone. It uses committed ownership when a working tree is not involved.
<!-- SECTION:FINAL_SUMMARY:END -->
