---
id: TASK-762
title: Move Groma bundles to OKF 0.3
status: Done
assignee:
  - '@claude'
created_date: '2026-12-24T21:56:32Z'
updated_date: '2026-12-24T23:47:27Z'
field_updated_at:
  status: '2026-12-24T22:04:44.850Z'
  content: '2026-12-24T23:47:27.882Z'
labels: []
dependencies: []
references:
  - architecture-model
  - markdown-storage
  - >-
    https://github.com/open-knowledge-format/open-knowledge-format/blob/main/SPEC.md
documentation:
  - docs/component-markdown.md
modified_files:
  - src/okf-profile.ts
  - src/groma-filesystem.ts
  - src/architecture-reader.ts
  - src/supergraph-flows.ts
  - src/architecture-model.ts
  - src/init-command.ts
  - src/architecture-markdown.ts
  - src/curate-rename.ts
  - test-bun/bundle-index.test.ts
  - test/architecture-model-errors.test.ts
  - test/architecture-model.test.ts
  - test-bun/rename.test.ts
  - docs/component-markdown.md
  - README.md
  - AGENTS.md
  - CONTRIBUTING.md
  - docs/index.md
  - docs/agent-instructions/index.md
  - docs/product-model.md
  - docs/scanners/cobol/index.md
  - docs/scanners/nasm/index.md
  - groma/project.md
  - src/types.ts
type: enhancement
ordinal: 793000
workflow_history:
  - at: '2026-12-24T21:56:34Z'
    status: In Progress
  - at: '2026-12-24T22:04:44Z'
    from: In Progress
    status: Done
    checked: {ac: [1, 2, 3, 4, 5, 6], dod: [1, 2, 3, 4]}
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
OKF development moved to https://github.com/open-knowledge-format/open-knowledge-format and its current version is 0.3. The repository Groma links to was marked deprecated on 2026-11-18. Groma refuses every bundle that does not declare exactly 0.2, and it refuses or deletes content that 0.3 allows, so a bundle written for 0.3 does not load. Projects and Git revisions written by groma.md 1.0.0 declare 0.2 and must keep loading.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 A project loads whatever okf_version its root index declares, and existing 0.2 projects and Git revisions still load
- [x] #2 A new project declares okf_version 0.3, and regenerating a root index keeps the frontmatter it already has, including title, description and license
- [x] #3 Markdown without a type and names that start with a dot are left out of the architecture, while a record with groma metadata and no type is still refused
- [x] #4 One tag written as text counts as one tag, empty tags count as no tags, and a missing or empty status counts as stable
- [x] #5 A link that starts with / resolves from the bundle root in relationships, flow steps and group members
- [x] #6 Documentation describes the OKF 0.3 profile and links the current specification repository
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
1. Storage: leave dot names out of GromaFileSystem.list, and let the root index writer keep the frontmatter text it finds. A new index declares OKF_VERSION, now 0.3.
2. Reader: drop the version and index metadata check. Skip Markdown without a type unless it carries groma metadata, which marks a damaged Groma record.
3. Model: read tags and status by the OKF rules for absent, empty and single values, and use the same status rule in the first-scan question.
4. Links: resolve a leading / from the bundle root. A document that moves keeps its root-relative links as written.
5. Docs, and the project overview through the groma CLI. The groma/index.md of this repository stays at 0.2 until a release accepts 0.3, because the pull request comparison runs the latest published groma.md.

Tests, each a rule of the OKF 0.3 specification or the upgrade rule for released formats:
- Bundle index: a kept title and version. Without it a regenerated index deletes authored metadata. No test covers an index with extra metadata.
- Reader: one bundle with a README, a dot folder and an unknown version loads the same elements; a groma record without a type is refused. Without it one plain README stops the project from loading, or a damaged record disappears silently.
- Model: scalar and empty tags, missing status, and a root-relative relationship link. Existing tests cover only the list form, a present status and relative links.
- Rename: a root-relative link follows its renamed target. Without it the rename leaves a dead link, because such links were never resolved before.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Verification
- Repository check: lint, types, 31 Node tests and 1036 Bun tests pass. The new and changed tests fail against the previous source.
- Scratch copy of this repository map declaring 0.3 with a title and license, a README.md, a dot folder, one text tag, a record without a status, and flow and group links that start with a slash: view, edit, add and rename work and the index keeps its metadata. A record with groma metadata and no type is refused by file name.
- `groma export --revision v1.0.0` reads the last release with the new reader.
- `groma scan` of this repository changes no other record.

Corrections during the work
- The reader still parses index.md, so malformed frontmatter is reported with its file name before a write needs it.
- Links that start with two slashes stay URLs, and a document that moves keeps its root-relative links as written.

Correction after the first Windows run
- The test that removes the type of a record looked for a plain line feed, so on a Windows checkout it changed nothing and the record still loaded. It now accepts both line endings. A clone with Windows line endings reproduced the failure, and the changed tests pass there. Groma refuses the damaged record with either line ending.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Groma reads OKF bundles of any declared version and new projects declare 0.3. Root index metadata survives regeneration. Markdown without a type and dot names are left out, a single or empty tag value and a missing status follow the OKF rules, and links may start at the bundle root. Documentation describes the 0.3 profile and links the specification at its new repository.

Follow-up: change okf_version in groma/index.md of this repository to 0.3 after a release that contains this change, because the pull request comparison runs the latest published groma.md.
<!-- SECTION:FINAL_SUMMARY:END -->
