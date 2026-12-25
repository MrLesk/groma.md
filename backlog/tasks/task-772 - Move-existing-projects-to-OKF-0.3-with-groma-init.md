---
id: TASK-772
title: Move existing projects to OKF 0.3 with groma init
status: Done
assignee:
  - '@claude'
created_date: '2026-12-25T08:03:39Z'
updated_date: '2026-12-25T08:33:53Z'
field_updated_at:
  content: '2026-12-25T08:33:53.990Z'
  status: '2026-12-25T08:33:53.990Z'
labels: []
dependencies:
  - TASK-762
references:
  - src/groma-filesystem.ts
  - src/initialize.ts
  - src/init-command.ts
  - >-
    https://github.com/open-knowledge-format/open-knowledge-format/blob/main/SPEC.md
documentation:
  - docs/component-markdown.md
  - docs/index.md
modified_files:
  - test-bun/bundle-index.test.ts
  - test-bun/work-source-selection.test.ts
  - src/groma-filesystem.ts
  - src/initialize.ts
  - src/init-command.ts
  - docs/component-markdown.md
  - docs/index.md
type: enhancement
ordinal: 794000
workflow_history:
  - at: '2026-12-25T08:03:43Z'
    status: In Progress
  - at: '2026-12-25T08:28:55Z'
    checked: {ac: [1, 2, 3, 4], dod: [1, 3, 4]}
  - at: '2026-12-25T08:33:53Z'
    from: In Progress
    status: Done
    checked: {dod: [2]}
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Projects that groma.md 1.0.0 or earlier created declare OKF 0.2 in their root index. Groma loads them, but nothing ever moves them to OKF 0.3, while new projects start there.

The declaration is the only difference. OKF 0.3 reads path fields and verification events differently from 0.2 (section 13.1 of the specification), and Groma has never written either.

`groma init` is the upgrade, so the person who runs it decides when the project moves. That matters for shared projects: groma.md 1.0.0 refuses every version except 0.2.

Running `groma init` again must therefore be safe on every existing project. It is, with one exception: in a terminal it adds Backlog.md to a finished project that does not use it (config.json, a backlog/ folder and AGENTS.md), or offers to install the CLI with yes preselected.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Running groma init on a project whose root index declares OKF 0.2 changes that declaration to 0.3, keeps the other index metadata and reports the project as updated; running it again changes nothing
- [x] #2 Scans, edits, viewing and exporting never change the declared version, and init leaves any version other than 0.2 alone
- [x] #3 Running groma init again on a project that has scanned components neither adds nor offers Backlog.md, while first setup still does
- [x] #4 The documentation says how an existing project moves to 0.3 and what running init again does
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
1. `GromaFileSystem` owns the root index, so the version change is one method there. It replaces only the version text. Regenerating the index keeps its frontmatter, as the specification requires, so the two stay separate steps.
2. `initializeGroma` calls it after refreshing the index, inside the same write, and reports `updated` when it changed something.
3. The wizard already stops after the settings summary when the project has scanned components. The Backlog.md offer moves behind that rule. A listed Backlog.md that cannot be initialized is still reported.
4. Update the contract and the init documentation.

Tests, authority: Alex on 2026-12-25 ("We should make the upgrade to happen with groma init. Groma init should be already idempotent").
- Wrong result: init leaves 0.2, loses the title or license, or changes something again on the second run. The existing index test asserts the old rule on exactly this path; it changes.
- Wrong result: init relabels a version Groma does not know. One assertion in the existing test of an unknown version.
- Wrong result: a finished project gains Backlog.md. Not covered: the wizard tests assert the opposite, because their fixture is a finished project. They move to an unfinished one, and one new test covers the finished one.

This repository's own `groma/index.md` stays at 0.2 until a release contains this change, because the pull request comparison runs the published groma.md, which refuses 0.3. Running `groma init` here after the release moves it.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Approach history: the first version changed the declaration automatically on the first scan or edit. Alex replaced it on 2026-12-25 with "We should make the upgrade to happen with groma init. Groma init should be already idempotent". The scan-time version was never pushed.

Finding: `groma init` was not idempotent in a terminal. With the published 1.0.0, accepting the default name in a finished project printed "Groma settings unchanged", but added Backlog.md to config.json, created backlog/ and changed AGENTS.md. The rule from "Make Groma init a repeatable Clack settings flow" (an existing architecture with components closes after its settings summary) had been bypassed when the Backlog.md step was placed before it. Setup keeps adding Backlog.md, as Alex decided on 2026-10-14.

Verified with a project made by the published groma.md 1.0.0 (init, TypeScript scanner, scan, commit):
- view, scan and edit with this build leave 0.2 in place.
- `groma init` with and without a terminal changes exactly one line, the declaration in groma/index.md, and prints "Updated Groma project". The second run prints "Groma settings unchanged" and changes nothing.
- The old commit still opens and compares with the upgraded one.
- A superproject and its two child projects each move with their own `groma init`.
- A new project set up in a terminal declares 0.3 and still gets Backlog.md.
- groma.md 1.0.0 refuses the upgraded project, as expected.

The new and changed tests failed before the change for the intended reason and also pass on a checkout with Windows line endings. A scan of this repository with this build changes no record and leaves its own 0.2 declaration.

Checks on this Mac: lint, types and 31 Node tests pass. Of 1106 Bun tests, 1032 pass, 68 are skipped and 6 hit their time limit (three Python, one Swift, one superproject export, one npm packaging test) while other sessions kept the load above 100 on 10 cores. None failed an assertion and none runs `groma init`.

The browser setup also calls the shared initialization, but only for a folder without project records, so it never changes an existing declaration.

Rerun of the six: the three Python tests and the superproject export pass alone. The Swift scanner needs 82 seconds to compile under this load, more than the test's 60; with it prebuilt, as in CI, all six Swift tests pass. The npm packaging test passes in 72 seconds with a longer limit.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Running `groma init` in a project from groma.md 1.0 or earlier changes the declared OKF version from 0.2 to 0.3 and reports the project as updated. Its records, and a title, description or license in the root index, stay as they are. A second run changes nothing. No other command changes a declared version, and versions other than 0.2 are left alone.

Running `groma init` again in a project with scanned components no longer adds or offers Backlog.md. First setup still does, and `groma plugin add backlog` adds it later.

groma.md 1.0.0 refuses OKF 0.3, so everyone who shares a project needs the next release before someone runs `groma init` in it. This repository's own index stays at 0.2 until that release.
<!-- SECTION:FINAL_SUMMARY:END -->
