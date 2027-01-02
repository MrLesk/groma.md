---
id: TASK-790
title: Keep Java evidence after javac reports errors and stops analyzing a class
status: Done
assignee:
  - '@codex'
created_date: '2026-12-28T19:55:34Z'
updated_date: '2026-12-28T20:21:54Z'
field_updated_at:
  content: '2026-12-28T20:21:54.140Z'
  status: '2026-12-28T20:21:54.140Z'
labels: []
dependencies: []
references:
  - plugins/scanners/java/java/md/groma/scanner/Main.java
  - https://github.com/MrLesk/groma.md/pull/199
modified_files:
  - plugins/scanners/java/java/md/groma/scanner/Main.java
  - test-bun/java-scanner.test.ts
  - docs/scanners/java/index.md
  - plugins/scanners/java/package.json
  - bun.lock
type: bug
ordinal: 808000
workflow_history:
  - at: '2026-12-28T19:55:37Z'
    status: In Progress
  - at: '2026-12-28T20:21:54Z'
    from: In Progress
    status: Done
    checked: {ac: [1, 2], dod: [1, 2, 3, 4]}
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
With a missing dependency and a generic cast, javac can throw while binding a class. Affected scans lose even the calls in unaffected files.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 After javac reports missing types and fails during class analysis, retain later proven calls and report incomplete analysis.
- [x] #2 Syntax errors and unrelated compiler failures remain visible. Recovery has a finite bound.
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
Continue the existing compiler task after a reported error interrupts class analysis. Existing missing-type fixtures do not trigger this exception. Keep #199’s consecutive generic casts followed by a known call to catch premature termination. Check the warning, other compiler stages, the package and documentation.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Repeated generic casts with a missing bound failed during javac analysis on JDK 25 and 27. The packaged regression keeps Later#step() as a known target and checks the warning. A raw worker run produced two warnings before identical diagnostics were combined. A joint build with #198 preserved calls in the following project and still stopped on invalid syntax. Reviewed parsing, diagnostics and the declaration visitor. Recovery accepts only a wrapped null pointer error after a compiler error and stops at the declaration count. The complete bun run check passed (1,104 Bun tests passed, 60 skipped). Readability review found no remaining flags on changed lines.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
A javac failure after a reported error can interrupt analysis of one class. The scanner reports this gap and continues with later classes within a fixed bound.
<!-- SECTION:FINAL_SUMMARY:END -->
