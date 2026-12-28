---
id: TASK-794
title: Scan consecutive COBOL COPY statements on one source line
status: Done
assignee:
  - '@codex'
created_date: '2026-12-28T20:04:38Z'
updated_date: '2026-12-28T20:24:30Z'
field_updated_at:
  content: '2026-12-28T20:24:30.398Z'
  status: '2026-12-28T20:24:30.398Z'
labels: []
dependencies: []
references:
  - plugins/scanners/cobol/java/md/groma/cobol/Source.java
  - plugins/scanners/cobol/java/md/groma/cobol/Main.java
  - test-bun/cobol-scanner.test.ts
  - docs/scanners/cobol/index.md
modified_files:
  - test-bun/cobol-scanner.test.ts
  - plugins/scanners/cobol/java/md/groma/cobol/Source.java
  - plugins/scanners/cobol/java/md/groma/cobol/Main.java
  - plugins/scanners/cobol/package.json
  - bun.lock
  - docs/scanners/cobol/index.md
type: bug
ordinal: 808000
workflow_history:
  - at: '2026-12-28T20:04:40Z'
    status: In Progress
  - at: '2026-12-28T20:24:30Z'
    from: In Progress
    status: Done
    checked: {ac: [1, 2, 3], dod: [1, 2, 3, 4]}
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Eclipse COBOL 2.6.0 aborts after expanding the first of two COPY statements on one line. The issue also occurs in copybooks and when a later member is missing.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Consecutive COPY statements expand through the configured engine in programs and nested copybooks, including COPY REPLACING.
- [x] #2 Diagnostic lines, command locations and offsets still refer to the unmodified source. Missing copybooks warn and genuine syntax errors still fail.
- [x] #3 Comments and literal text are not interpreted as COPY statements. Document the behavior and update the package.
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
Use the bundled COBOL preprocessor to recognize directives in fixed-format source. Give consecutive directives separate lines in memory and map positions back to their original lines. The current fixture exercises a single replacement only. Reproduce the same-line crash with a second member and with a nested pair, then check replacement evidence, missing-member warnings and the existing call after the directives. Check comments, quoted text and original positions with the packaged scanner.

The same expanded-line failure occurs with COPY followed by ++INCLUDE or EXEC SQL INCLUDE. Parse all three statement forms with the bundled grammar. Test a valid outer COPY REPLACING, nested mixed directives, ignored text, and a missing final member that must warn on the physical line.

A missing nested member triggered both its own missing-copybook warning and a fatal copybookHasErrors summary on the parent. Rely on each included file’s specific diagnostics. In the mixed nested case, also replace that copybook with invalid syntax to prove that a real child error remains fatal.

Use two COPY-like phrases in the quoted literal to exercise the candidate check. A parser that split quoted text would fail the existing template scan or report extra warnings.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Reproduced fromIndex(15) > toIndex(7) with the bundled Eclipse 2.6.0 engine. Verified nested, quoted, lower-case, repeated and multiline COPY, COPY REPLACING, ++INCLUDE and EXEC SQL INCLUDE, comments, literals, CRLF and original CALL positions. A missing child still warns on the correct original line. A broken child still fails on its own file. Both packaged tests passed with 33 assertions. The complete bun run check passed (1,104 Bun tests passed, 60 skipped). Readability and simplicity reviews found no remaining issue in changed lines.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
The scanner separates same-line copybook directives only for the parser and maps the results back to the original files. The child diagnostic determines whether to warn or stop.
<!-- SECTION:FINAL_SUMMARY:END -->
