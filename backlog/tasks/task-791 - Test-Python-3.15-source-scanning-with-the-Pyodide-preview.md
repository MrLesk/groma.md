---
id: TASK-791
title: Test Python 3.15 source scanning with the Pyodide preview
status: Done
assignee:
  - '@codex'
created_date: '2026-12-28T19:59:32Z'
updated_date: '2026-12-28T20:15:39Z'
field_updated_at:
  content: '2026-12-28T20:15:39.532Z'
  status: '2026-12-28T20:15:39.531Z'
labels: []
dependencies: []
references:
  - plugins/scanners/python/package.json
  - plugins/scanners/python/worker/runtime.ts
  - test-bun/python-scanner.test.ts
modified_files:
  - test-bun/python-scanner.test.ts
  - plugins/scanners/python/package.json
  - bun.lock
  - plugins/scanners/python/THIRD-PARTY-NOTICES.txt
  - docs/scanners/python/index.md
type: enhancement
ordinal: 808000
workflow_history:
  - at: '2026-12-28T19:59:36Z'
    status: In Progress
  - at: '2026-12-28T20:15:39Z'
    from: In Progress
    status: Done
    checked: {ac: [1, 2, 3], dod: [1, 2, 3, 4]}
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Alex requested an isolated preview PR. The stable bundled Python parser rejects valid 3.15 lazy imports.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The packaged scanner reads a Python 3.15 lazy import and retains the declarations and source positions that follow.
- [x] #2 The existing scanner and repository checks pass or any preview limitations are documented.
- [x] #3 Package notices and scanner documentation identify the preview runtime and the tested scope.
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
Exercise the packaged worker on lazy import syntax, which the current stable worker rejects before finding a later declaration. Existing Python fixtures use older syntax. Extend an existing supported scan case to check that the declaration survives. Validate both the preview and existing coverage, and record its actual Python version and limits.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
The old packaged worker rejected lazy import as invalid syntax. The preview reports CPython 3.15.2 and returns the declaration at the original position, without importing the missing module. All 18 Python scanner tests, the frozen installation and bun run check passed. The Python and Pyodide licenses match the pinned sources. Readability review found no issues on changed lines. This is a prerelease parser trial, with no inference about when lazy imports execute.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
The isolated preview reads Python 3.15 syntax through Pyodide 315.0.0-alpha.3. The scanner guide states the runtime and inference limits.
<!-- SECTION:FINAL_SUMMARY:END -->
