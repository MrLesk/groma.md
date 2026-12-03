---
id: TASK-689
title: Recognize WXT background application entries
status: Done
assignee:
  - '@codex'
created_date: '2026-12-03T11:06:11Z'
updated_date: '2026-12-03T11:22:48Z'
labels: []
dependencies: []
references:
  - https://wxt.dev/guide/essentials/entrypoints.html#background
  - plugins/scanners/entry-points/javascript.ts
  - plugins/scanners/typescript/src/scan.ts
  - docs/scanners/evidence.md
documentation:
  - docs/scanners/evidence.md
  - docs/scanners/javascript/index.md
  - docs/scanners/typescript/index.md
modified_files:
  - features/scan.feature
  - test-bun/execution-evidence.test.ts
  - plugins/scanners/entry-points/javascript.ts
  - docs/scanners/javascript/index.md
  - docs/scanners/typescript/index.md
  - docs/scanners/evidence.md
  - groma/systems/groma-md/containers/export/components/island.md
type: enhancement
ordinal: 724000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
WXT projects declare their extension background runtime through conventional entrypoint files such as `entrypoints/background.ts`. The TypeScript scanner currently understands Node scripts, Angular/Nx targets, and HTML entries but emits no execution-entry evidence for WXT, so Groma leaves background-owned components in the Unidentified container even though the framework provides positive launch evidence.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Scanning a WXT project with the default background entrypoint creates or reuses one application container for that background runtime.
- [x] #2 Components move into the WXT background container only when all of their owned files belong unambiguously to that execution entry; shared or unrelated UI code remains outside it.
- [x] #3 Existing JavaScript and TypeScript entrypoint detection continues to pass, and focused tests cover the WXT convention and absent candidates.
- [x] #4 The scanner documentation states the supported WXT background convention and its current limits.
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
1. Add focused JavaScript and TypeScript evidence tests for both conventional WXT background paths, absent dependency/source cases, and container placement.
2. Extend the shared JavaScript entry reader to propose WXT background entries only for packages that declare WXT, reusing existing import-closure and core placement rules.
3. Document the supported conventions, dependency requirement, TypeScript generated-config requirement, and unsupported custom entry directory/build filters.
4. Run focused scanner regressions, lint, type checking, the required Groma scan, and disposable AI Page Assistant validation.
5. Commit the task-scoped changes, push the contribution branch, and open the upstream pull request.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Red/green evidence: the new TypeScript convention tests initially failed with empty entryPoints, then passed after the shared entry reader added WXT candidates.

Implementation recognizes `entrypoints/background.ts`, `entrypoints/background/index.ts`, `entrypoints/background.js`, and `entrypoints/background/index.js` only when the nearest package manifest declares `wxt` in dependencies, devDependencies, optionalDependencies, or peerDependencies. Existing source mapping and import closure discard absent candidates and determine members; core remains solely responsible for C4 placement.

Focused verification passed: 17 execution/manifest/core-entry tests; 51 JavaScript, TypeScript, workspace, placement, and scanner tests; and 12 nested-scanner tests rerun with the repository timeout. Biome lint completed with only four pre-existing warnings/infos, the scrollbar lint passed, TypeScript 7.1.0-beta type checking passed, and `git diff --check` passed. `groma scan` completed twice (created 0, refreshed 115, findings 50), retaining saved data for unavailable optional C#, Go, Java, and Rust workers and refreshing the generated Island relationship.

`bun run check` reached the broad test phase after lint and type checking, with 935 passing and 67 skipped tests, but ended with 32 environment failures: unavailable Java/Kotlin/Swift/Scala workers or SDKs, no C compiler for NASM, and the VM npm CA probe. No task-related focused test failed.

Disposable AI Page Assistant validation found the WXT background entry. A clean clone without the ignored generated `.wxt/tsconfig.json` retained only the physical entry and reported the existing missing-config warning because the project custom `@src` alias could not resolve. With the same generated WXT config present as the current project working state, the entry contained 219 source files, core created one Background container, and moved Extension Lifecycle and Run Coordinator. Local Data Store and Model Integration correctly remained system-parented because their files also belong to recognized options/side-panel/test-panel entries; Agent Runtime and Validation Harness also remained outside because some authored files are not background members.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
The JavaScript/TypeScript entry reader now recognizes WXT’s conventional background source paths for packages that declare WXT. Focused tests cover TypeScript and JavaScript flat/nested conventions, absent evidence, automatic container creation, and unrelated-entry exclusion. Scanner documentation records the supported conventions and limits. Validation against AI Page Assistant created the Background container and preserved ambiguous/shared components outside it.
<!-- SECTION:FINAL_SUMMARY:END -->
