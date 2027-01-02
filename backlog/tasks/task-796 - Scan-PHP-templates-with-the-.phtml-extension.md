---
id: TASK-796
title: Scan PHP templates with the .phtml extension
status: Done
assignee:
  - '@codex'
created_date: '2026-12-28T20:28:15Z'
updated_date: '2026-12-28T20:33:50Z'
field_updated_at:
  content: '2026-12-28T20:33:50.913Z'
  status: '2026-12-28T20:33:50.913Z'
labels: []
dependencies: []
references:
  - plugins/scanners/php/package.json
  - plugins/scanners/php/src/index.ts
  - test-bun/php-scanner.test.ts
  - https://github.com/MrLesk/groma.md/pull/197
modified_files:
  - features/scan.feature
  - test-bun/php-scanner.test.ts
  - plugins/scanners/php/package.json
  - bun.lock
  - plugins/scanners/php/src/index.ts
  - docs/scanners/php/index.md
type: feature
ordinal: 808000
workflow_history:
  - at: '2026-12-28T20:28:19Z'
    status: In Progress
  - at: '2026-12-28T20:33:50Z'
    from: In Progress
    status: Done
    checked: {ac: [1, 2], dod: [1, 2, 3, 4]}
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
A developer scanning an application with PHP view scripts should see its .phtml files, their declarations and outlines just like embedded PHP in .php files. The existing parser already reads the markup and embedded PHP. The manifest and inventory currently omit .phtml.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Discovery, source listing and packaged scans include .phtml alongside .php and preserve Composer command selection.
- [x] #2 A mixed markup and PHP template retains authored declarations, calls and outline positions without creating an application entry.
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
Use the existing PHP scanner and parser. Files appear as normal Code links in OKF and support ownership by an existing C4 component. The user requested template support. Current tests only use view.php. Move the same fixture to .phtml in a focused package flow to catch exclusion from discovery or listing and verify embedded PHP at the original position. Keep the existing .php checks and Composer commands. No changes to parser syntax or Blade directives.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
A mixed HTML and PHP view was scanned as .php and .blade.php, but its .phtml spelling was absent from discovery and listing. The same fixture now works as the only source in a project. The packaged scan preserves the nested call offset and original outline line, without adding a launch point. The PHP suite passed all 9 tests with 50 assertions. The full bun run check passed (1,104 Bun tests passed, 60 skipped). Readability findings concerned unchanged lines.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
A PHP view script using .phtml now reaches the same parser and Code outline as .php. This adds no special template language or PHP runtime.
<!-- SECTION:FINAL_SUMMARY:END -->
