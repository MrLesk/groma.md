---
id: TASK-795
title: Scan Razor views and Blazor components in C# projects
status: Done
assignee:
  - '@codex'
created_date: '2026-12-28T20:21:59Z'
updated_date: '2026-12-28T20:51:02Z'
field_updated_at:
  content: '2026-12-28T20:51:02.526Z'
  status: '2026-12-28T20:51:02.526Z'
labels: []
dependencies:
  - TASK-797
references:
  - plugins/scanners/csharp/package.json
  - plugins/scanners/csharp/src/adapter.ts
  - plugins/scanners/csharp/dotnet/ProjectGraph.cs
  - plugins/scanners/csharp/dotnet/SourceProject.cs
  - plugins/scanners/csharp/dotnet/Scanner.cs
  - plugins/scanners/csharp/dotnet/OperationEvidence.cs
  - plugins/scanners/csharp/dotnet/SourceOutline.cs
  - https://github.com/MrLesk/groma.md/pull/197
modified_files:
  - features/scan.feature
  - test-bun/csharp-templates.test.ts
  - plugins/scanners/csharp/package.json
  - bun.lock
  - plugins/scanners/csharp/src/adapter.ts
  - plugins/scanners/csharp/dotnet/Groma.CSharpScanner.csproj
  - plugins/scanners/csharp/dotnet/ProjectGraph.cs
  - plugins/scanners/csharp/dotnet/RazorTemplate.cs
  - plugins/scanners/csharp/dotnet/SourceProject.cs
  - plugins/scanners/csharp/dotnet/PartialSourceUnits.cs
  - plugins/scanners/csharp/dotnet/SourceOutline.cs
  - plugins/scanners/csharp/dotnet/test/OutlineTests.cs
  - plugins/scanners/csharp/dotnet/Scanner.cs
  - plugins/scanners/csharp/dotnet/OperationEvidence.cs
  - groma/systems/groma-md/containers/csharp-worker/components/razortemplate.md
  - >-
    groma/systems/groma-md/containers/csharp-worker/components/csharp-analysis.md
  - docs/scanners/dotnet-csharp/index.md
type: feature
ordinal: 808000
workflow_history:
  - at: '2026-12-28T20:22:01Z'
    status: In Progress
  - at: '2026-12-28T20:51:02Z'
    from: In Progress
    status: Done
    checked: {ac: [1, 2, 3], dod: [1, 2, 3, 4]}
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
When a developer scans a Razor project, .cshtml and .razor files should appear as project source, with authored C# declarations, calls and outlines at the written lines. The C# scanner currently leaves both extensions out of its inventory.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The packaged scanner selects .cshtml and .razor files for a Razor project, honors project exclusions and retains markup-only files. An existing entry can include them but templates never launch an application.
- [x] #2 Embedded C# declarations and supported local calls use template line numbers. Comments, escaped markup and generated helpers contribute no symbols, comparison tokens or named operations.
- [x] #3 Code outlines show authored methods at their template lines. Documentation explains the scope and the scanner remains self-contained.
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
The requested parallel to ERB means the C# plugin interprets Razor and sends ordinary files and operations. Under OKF the reader sees normal Code links. Under C4 a template supplies source evidence for an existing component. It does not create another level, application or render relationship. Use the bundled Microsoft Razor compiler in memory and map authored code to the template. The packaged C# tests only exercise .cs files. Add one project flow with .cshtml and .razor, a local call, escaped content, markup-only and excluded files. Check original lines, project and entry membership, and absence of generated helpers in the scan and outline. Reuse existing C# coverage for normal source.

The scanner contract only permits startLine and endLine together with comparison tokens. A template body also contains markup, so use the call and Code outline lines for authored positions and omit the entire comparison range, as the ERB scanner does.

A real view expression @Title() was reported as missing Write on its own line. The compiler maps the generated prefix to that same line. Add one assertion to the template flow that a valid view produces no warnings, and use the Razor mapping offset to exclude generated prefixes. Keep warnings for written names.

A Web project with only a template declaring static void Main made Roslyn report that template as a launch point. The project flow already checks membership in a real entry, which hides this case. Extend that flow with a template alone and check it is kept as source but supplies no entry, as required by criterion 1.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Stacked on the C# binding fix in #309 because both change the same scan loop and scanner version. The template change applies to the scanner with that guard in place.

The packaged flow first missed both templates. A generated Write call later caused a false warning for an authored view expression. Use the character offset in the compiler's line mapping to exclude the generated prefix. A separate Web project with only a static Main declared in a template confirmed a false launch point in both extensions. The regression failed before the entry filter and passed after it. Code still lists the author’s Main method.

The 11 packaged C# tests passed with 65 assertions, including original method and call lines, ordinary Code outlines, markup-only files, project exclusions, launch points and omitted comparison tokens. All 31 .NET tests passed. Checked 14 additional examples across SDKs, paths, includes, code-behind, missing types and syntax errors. Two fresh paths with no .NET on PATH gave identical scan results. The complete bun run check passed with 1,104 Bun tests and 60 conditional skips.

Grouped the new compiler code into the existing C# analysis component. Simplicity and readability reviews clarified how the bundled compiler supplies source and how generated code is filtered. Final specification, quality and complexity reviews found no open blockers.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Web, Razor and Blazor WebAssembly projects keep .cshtml and .razor files with their written C# methods and local calls. The scanner maps calls and Code outlines to template lines without adding launch points or comparison tokens. Shared imports, tag helpers and render relationships are outside this scope.
<!-- SECTION:FINAL_SUMMARY:END -->
