---
id: TASK-797
title: Keep C# source when Roslyn cannot bind a type declaration
status: Done
assignee:
  - '@codex'
created_date: '2026-12-28T20:36:15Z'
updated_date: '2026-12-28T20:48:20Z'
field_updated_at:
  content: '2026-12-28T20:48:20.402Z'
  status: '2026-12-28T20:48:20.402Z'
labels: []
dependencies: []
references:
  - plugins/scanners/csharp/dotnet/Scanner.cs
  - plugins/scanners/csharp/dotnet/PartialSourceUnits.cs
  - docs/scanners/dotnet-csharp/index.md
modified_files:
  - plugins/scanners/csharp/dotnet/Scanner.cs
  - docs/scanners/dotnet-csharp/index.md
  - plugins/scanners/csharp/package.json
  - bun.lock
type: bug
ordinal: 808000
workflow_history:
  - at: '2026-12-28T20:36:23Z'
    status: In Progress
  - at: '2026-12-28T20:48:20Z'
    from: In Progress
    status: Done
    checked: {ac: [1, 2], dod: [1, 2, 3, 4]}
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The scanner currently stops the whole project if Roslyn returns no type symbol for one syntactically valid declaration. Preserve the file and other declarations without guessing the missing identity. This is a guard for an explicit failure path. The investigation has not reproduced a null symbol in a real project.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 When one type has no named symbol, omit that symbol and report the file and written line. Retain the file, the other identified symbols and proven calls.
- [x] #2 Keep syntax failures and existing compiler warnings intact. Check similar binding decisions in the C# scanner and describe the limitation.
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
Match the existing partial-class and operation rules. A C# symbol is scanner evidence, not an OKF record or a C4 element. Preserve ordinary Code references. Existing C# flow tests cover syntax errors, missing dependencies and shared files. The audit has not found source that makes Roslyn return a null type, so use a separate controlled check of that branch in a scratch build and distinguish it from the real-source runs. Avoid adding an artificial compiler seam or a test of code text.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Checked partial types, operation extraction, comparison tokens and HTTP evidence. They already skip facts they cannot establish. Of 59 valid source examples, including shared sources, missing dependencies and indexers, none triggered this null type result. Three malformed sources still failed. In a separate scratch build I forced only the declared symbol for one named type to be null. Before this change the entire scan failed. After it, Orders.cs had one CSHARP_UNBOUND_TYPE warning at line 2, the other type, and the bound call to Ping from the affected type. Invalid syntax still failed. No compiler substitute ships with the scanner.

The 31 .NET tests and bun run check passed, with 1,103 Bun tests and 60 conditional skips. An earlier package test timeout during heavy load did not recur at its existing limit. Readability review separated the file's projects from its symbols. The change needs no new architecture owner or relationship.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
A type declaration without a named symbol no longer stops the scan. The C# worker reports its file and line and keeps other symbols and calls. The missing symbol was simulated because the real examples all returned one.
<!-- SECTION:FINAL_SUMMARY:END -->
