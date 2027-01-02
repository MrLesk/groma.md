---
id: TASK-795
title: Scan Razor views and Blazor components in C# projects
status: Done
assignee:
  - '@codex'
created_date: '2026-12-28T20:21:59Z'
updated_date: '2026-12-28T21:30:47Z'
field_updated_at:
  status: '2026-12-28T21:30:47.217Z'
  content: '2026-12-28T21:30:47.217Z'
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
  - at: '2026-12-28T21:01:28Z'
    from: Done
    status: In Progress
  - at: '2026-12-28T21:06:38Z'
    from: In Progress
    status: Done
  - at: '2026-12-28T21:22:56Z'
    from: Done
    status: In Progress
  - at: '2026-12-28T21:30:47Z'
    from: In Progress
    status: Done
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

The packaged CI flow exposed that a Blazor template can produce separate C# partial classes for authored members and the page body. The .cshtml inline call passes even when a scanner keeps only the .razor declarations. Keep all generated parts for the same file and add one inline call in the component to prove the page body and its target are both retained at their written lines.

Criterion 1 keeps the application entry when templates are present. The packaged test checks a template by itself and a project with top-level statements. Neither catches the conflict reported in review on #310. With an explicit Program.Main plus an authored Main in either template extension, Roslyn selected no application entry. Add both files to the existing packaged flow and check that Program.cs owns an entry including the template. Resolve the entry with ordinary C# source and keep the full compilation for symbols, diagnostics and file membership.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Stacked on the C# binding fix in #309 because both change the same scan loop and scanner version. The template change applies to the scanner with that guard in place.

The packaged flow first missed both templates. A generated Write call later caused a false warning for an authored view expression. Use the character offset in the compiler's line mapping to exclude the generated prefix. A separate Web project with only a static Main declared in a template confirmed a false launch point in both extensions. The regression failed before the entry filter and passed after it. Code still lists the author’s Main method.

The 11 packaged C# tests passed with 65 assertions, including original method and call lines, ordinary Code outlines, markup-only files, project exclusions, launch points and omitted comparison tokens. All 31 .NET tests passed. Checked 14 additional examples across SDKs, paths, includes, code-behind, missing types and syntax errors. Two fresh paths with no .NET on PATH gave identical scan results. The complete bun run check passed with 1,104 Bun tests and 60 conditional skips.

Grouped the new compiler code into the existing C# analysis component. Simplicity and readability reviews clarified how the bundled compiler supplies source and how generated code is filtered. Final specification, quality and complexity reviews found no open blockers.

A clean package built with the SDK installed on the Ubuntu runner reproduced the Sequence contains more than one element error. The .NET 11 Razor generator emits a declaration and a render body for each component. The earlier local run had silently reused the .NET 10 compiler in test/bin. MSBuild ResolveReferences selected that file as a CandidateAssemblyFile despite the SDK hint path. Exclude the nested test project from worker build inputs and verify a change of SDK with prior test outputs still present.

The SDK 11.0.100 worker produced the same failure as Ubuntu and Windows before this correction. With the declarations and render body in one document, both 11.0.100 and 10.0.402 passed the 11 packaged tests with 66 assertions and all 31 .NET tests. After switching SDKs, the staged compiler matched the requested SDK byte for byte even with the previous test build present. The 14 additional examples and the two-path repeat check agreed. The .NET 11 package passed its fresh checkout test. The complete check passed again with 1,104 Bun tests and 60 conditional skips. The targeted review and codehygiene found no further issues.

Review of #310 found an explicit Program.Main could disappear when a template also defined Main. The packaged regression returned no entry before the fix. Resolve the entry from a copy of the Roslyn compilation without templates. Both .razor and .cshtml now keep the application entry and membership, and neither starts the application alone. A separate .NET build confirmed CS0017 is a real compiler error in that example. The scanner preserves it as a warning from the full compilation.

With this correction, both SDKs passed 11 packaged tests with 67 assertions and 31 .NET tests. The package also passed a fresh checkout. After refreshing the Python and COBOL packages from main and installing the Rust test build in the checkout, bun run check passed with 26 Node and 1,147 Bun tests and 27 separate packaging cases skipped. Codehygiene flagged no changed lines.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Web, Razor and Blazor WebAssembly projects keep .cshtml and .razor files with their written C# methods and local calls. The scanner maps calls and Code outlines to template lines without adding launch points or comparison tokens. Shared imports, tag helpers and render relationships are outside this scope.
<!-- SECTION:FINAL_SUMMARY:END -->
