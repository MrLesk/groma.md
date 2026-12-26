---
id: TASK-784
title: Add an experimental Blood scanner
status: Done
assignee:
  - '@codex'
created_date: '2026-12-26T21:06:22Z'
updated_date: '2026-12-26T21:32:58Z'
field_updated_at:
  content: '2026-12-26T21:32:58.156Z'
  status: '2026-12-26T21:32:58.156Z'
labels: []
dependencies: []
references:
  - plugins/scanners/blood/src/index.ts
  - src/scanner/modules/official-catalog.ts
  - cli-experimental-scanners
  - project
documentation:
  - docs/scanners/creating-a-plugin.md
  - docs/scanners/evidence.md
  - docs/component-markdown.md
modified_files:
  - plugins/scanners/blood/package.json
  - bun.lock
  - plugins/scanners/blood/assets/blood-syntax.patch
  - plugins/scanners/blood/assets/tree-sitter-blood.wasm
  - plugins/scanners/blood/THIRD-PARTY-NOTICES.txt
  - plugins/scanners/blood/build.ts
  - plugins/scanners/blood/src/parser.ts
  - plugins/scanners/blood/src/calls.ts
  - plugins/scanners/blood/src/declarations.ts
  - plugins/scanners/blood/src/index.ts
  - src/scanner/modules/official-catalog.ts
  - scripts/scanner-release.ts
  - .github/workflows/ci.yml
  - test-bun/scanner-fresh-checkout.test.ts
  - plugins/scanners/blood/.gitignore
  - docs/scanners/blood/index.md
  - test/fixtures/blood-source/app/package.blood
  - test/fixtures/blood-source/app/src/order.blood
  - test/fixtures/blood-source/app/src/main.blood
  - test-bun/blood-scanner.test.ts
  - README.md
  - docs/scanners/index.md
  - docs/scanners/discovery.md
  - docs/scanners/evidence.md
  - docs/scanners/creating-a-plugin.md
  - docs/scanners/blood/validation.md
  - groma/systems/groma-md/components/calls.md
  - groma/systems/groma-md/components/declarations.md
  - groma/systems/groma-md/components/parser.md
  - groma/systems/groma-md/components/src-index.md
  - groma/systems/groma-md/containers/cli/components/src-index.md
  - groma/systems/groma-md/containers/cli/components/declarations.md
  - groma/systems/groma-md/containers/cli/components/calls.md
  - groma/systems/groma-md/containers/cli/components/parser.md
  - groma/systems/groma-md/containers/cli/components/blood-scanner.md
  - groma/groups/cli-experimental-scanners.md
  - groma/project.md
type: feature
ordinal: 806000
workflow_history:
  - at: '2026-12-26T21:06:23Z'
    status: In Progress
  - at: '2026-12-26T21:32:58Z'
    from: In Progress
    status: Done
    checked: {ac: [1, 2, 3, 4], dod: [1, 2, 3, 4]}
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Developers using Anomaly's Blood language need to find their .blood code on the Groma map and inspect declarations without installing a compiler or running the project.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Groma discovers Blood files and can load a self-contained experimental scanner package through the normal plugin and release paths.
- [x] #2 The scanner lists and scans only selected Blood source. It produces stable file and root membership, symbols and Code outlines with source lines, visibility and entry markers. Invalid or unsupported syntax fails with a location and no partial observation.
- [x] #3 Blood function bodies, calls and supported program entries use the existing evidence contract. The scanner preserves uncertainty and leaves C4 placement and relationships to core.
- [x] #4 A fresh checkout can be scanned repeatedly without language tools, downloads, project builds or changes to its source. Documentation describes installation, limits and validation on real Blood source.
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
1. Bundle Blood v0.0.24's Tree-sitter grammar, the small patch for tagged strings and Migration records, and the WebAssembly runtime. Record the pinned revision, license and rebuild steps.
2. Select .blood files through the manifest and distinguish metadata from source. Use the nearest selected package for root membership. Parse selected sources with physical locations and stop on syntax errors. Report declarations, type members, executable functions, unresolved calls and file-local evidence for public main programs. Core owns C4 placement and Markdown storage.
3. Register discovery and release packaging, describe scope and validation, and map the plugin under the CLI with the experimental scanners.
4. The authoring guide requires deterministic file inventory, roots, outlines and failure behavior. No existing fixture uses Blood. One packaged scan and outline should catch metadata or excluded tests appearing as code, lost or duplicated dotted methods, incorrect visibility or locations, and partial results after a syntax error. Reproduced tagged SQL and Migration failures require those inputs in the flow.
5. The evidence contract rules out guessing execution, provider identity and caller ownership. In the same fixture, check that signatures, patterns, SQL text, callbacks and private main functions cannot produce false evidence while executable calls and public main remain visible. Add the package to the existing isolated fresh-checkout run to catch missing assets, source changes and reliance on host tools.
6. Verify discovery, readiness, repeated scans and Code outlines on real mixed and Blood-only projects. Run focused checks, the simplicity and quality reviews, bun run check and codehygiene. Commit and push only this task on its own branch.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Parser trial with the official v0.0.24 grammar (41b020de0f8213cccfbd1d538d937ca0eb4b9c1a) failed on server/src/accounts.blood:46 and todos.blood:54 in benzend/blood-solid-starter, and bench/everyday/todobackend/main.blood:812 and releases/migrations/to-0.0.24.blood:25 in anomalyco/blood. The compiler tests specify adjacent tagged strings and the release data uses a Migration record. Both are legitimate .blood inputs. Keep the changes limited to these syntax gaps and verify against the same revisions.

Rebuilt the grammar twice with Tree-sitter 0.27.3. Identical SHA-256, 37 upstream grammar tests passed. The packaged scanner passed its Blood fixture and the offline fresh-checkout test. It scanned pinned copies of blood-solid-starter, parallel-worlds, thorn and anomalyco/blood twice. The 12, 6, 30 and 3,493 Blood files each had one owner. Architecture Markdown and application sources were unchanged across rescans. Both TypeScript companions supplied outlines. The HTTP and WebAssembly calls remain unproven, as recorded with the source lines in docs/scanners/blood/validation.md.

The scanner is one C4 component under the CLI. The existing OKF component page lists its source paths and links it from the experimental scanner group. Readers can see its role in ordinary Markdown. Groma core alone interprets the returned source evidence for placement and relationships. No new Markdown fields or architecture levels are needed.

The cold simplicity review found no blockers. The scan now selects source files once. A comment explains why methods whose type is declared in another file need a local outline row. The focused scan, offline test, type checking and Groma self-scan passed after these changes.

Specification and quality review traced discovery through the package manifest, parsing, declaration grouping, calls and Groma's placement rules. The fixture distinguishes a private main, a real entry, signatures and local bodies. It checks a qualified method marker and positions following a non-BMP character. Installing the packed archive in a clean repository verified file ownership. A broken source reported line 2 and column 1 and preserved the previous map. The plugin now leaves the scanner prefix to the registry so the message names Blood once. The archive passed the offline test, and the installed Groma 1.0.0 CLI also loaded the local package.

The initial repository run used an outdated local Rust binary without a staged package. A C# test also timed out during concurrent builds. Rebuilding with the project's pinned Rust 1.99.1 and running the affected files after compilation gave 16 passing tests. No test cases, timeouts or assertions were changed.

Final bun run check passed with 26 Node and 1,143 Bun tests passing, 29 optional Bun tests skipped, and no failures. The separate fresh-checkout run passed for the extracted Blood archive. Codehygiene reported no readability findings on changed lines in the nine TypeScript files. The full-context review confirmed the module boundaries and the single CLI component. Groma self-scan created no further components. The project keeps its existing scanner mechanism, OKF profile and C4 levels.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Added @groma/scanner-blood 0.1.0 for Anomaly's Blood. Its packaged parser gives developers a Code outline, package membership, public program entries and unresolved calls without compiling or running their project. Two scans of each of four pinned repositories retained one owner per file, stable Markdown and unchanged application source. The offline package test and repository checks passed. Syntax alone cannot establish service providers, HTTP routes or WebAssembly bindings. Installation and qualification details are in docs/scanners/blood/.
<!-- SECTION:FINAL_SUMMARY:END -->
