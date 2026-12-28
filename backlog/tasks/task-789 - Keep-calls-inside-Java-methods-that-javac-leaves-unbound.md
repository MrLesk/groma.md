---
id: TASK-789
title: Keep calls inside Java methods that javac leaves unbound
status: Done
assignee:
  - '@codex'
created_date: '2026-12-28T19:53:07Z'
updated_date: '2026-12-28T20:18:59Z'
field_updated_at:
  content: '2026-12-28T20:18:59.379Z'
  status: '2026-12-28T20:18:59.379Z'
labels: []
dependencies: []
references:
  - plugins/scanners/java/java/md/groma/scanner/Declarations.java
  - https://github.com/MrLesk/groma.md/pull/198
modified_files:
  - plugins/scanners/java/java/md/groma/scanner/Declarations.java
  - test-bun/java-scanner.test.ts
  - docs/scanners/java/index.md
  - plugins/scanners/java/package.json
  - bun.lock
type: bug
ordinal: 808000
workflow_history:
  - at: '2026-12-28T19:53:10Z'
    status: In Progress
  - at: '2026-12-28T20:18:59Z'
    from: In Progress
    status: Done
    checked: {ac: [1, 2], dod: [1, 2, 3, 4]}
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
An anonymous method inside a conditional argument of an unresolved superclass can have a body without a symbol. Its calls still belong to that method.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 An unbound method remains the caller of its body without fabricated bindings or duplicate tokens.
- [x] #2 Other declaration paths preserve proven local calls and syntax failures still fail the scan.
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
Use the method name and existing operation identity when javac has no symbol. Ordinary missing-type coverage missed an anonymous method in a super argument. Keep the regression case from #198 and check caller attribution and absence of comparison tokens. Inspect similar declarations, document the limit and update the package.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
The original worker stopped on an anonymous method in a conditional super argument. The packaged regression now keeps callback as the caller and omits comparison tokens. The class, token, call and HTTP extractors already guard missing or unrelated symbols. A worker built with both Java changes also handled nested classes, enums, records, lambdas, ambiguous overloads and missing types in the same batch. A syntax error still failed. The complete bun run check passed (1,104 Bun tests passed, 60 skipped). Readability review found no remaining flags on changed lines.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
A method can own calls even when javac gives it no symbol. Its written name is enough for the caller, but it cannot prove a target or supply tokens for copy detection.
<!-- SECTION:FINAL_SUMMARY:END -->
