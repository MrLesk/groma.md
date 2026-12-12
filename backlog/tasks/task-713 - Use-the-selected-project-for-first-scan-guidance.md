---
id: TASK-713
title: Use the selected project for first-scan guidance
status: Done
assignee:
  - '@codex'
created_date: '2026-12-12T18:31:28Z'
updated_date: '2026-12-12T18:35:43Z'
labels: []
dependencies: []
references:
  - src/cli.ts
  - test-bun/first-scan-curation.test.ts
  - docs/agent-instructions/index.md
  - docs/agent-instructions/backlog.md
  - src/instructions.ts
modified_files:
  - test-bun/first-scan-curation.test.ts
  - src/cli.ts
  - docs/agent-instructions/index.md
  - docs/agent-instructions/backlog.md
  - src/instructions.ts
type: bug
ordinal: 747000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
When an agent opens groma --in <project> agent-instructions from a superproject, the guide checks the current directory. It can miss a newly scanned child or ask about the wrong project.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The guide index checks the selected checkout for the first-scan prompt, just as view does.
- [x] #2 After the selected map has authored descriptions the prompt goes away. Named guides still show only the requested guide.
- [x] #3 The agent index and Backlog guide show where to select the project. Human examples distinguish the two keys.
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
1. Mount the existing first-scan test project beneath a workspace and show that the guide index misses the child notice.
2. Resolve the command root for the index through the same selector as view. Preserve static named guides.
3. Check both the fresh and described child, run repository checks and review the diff.

Explain first-scan targeting in the agent index and show the two project selectors in the linked guides.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
The mounted shop test failed before the fix because the index inspected the hub. It now shows the first-scan prompt for the selected child and stops after the description is saved. Verified named guides, a nested checkout path, the two selector examples and the invalid-project message with the CLI. The full check passed with Node 26.12.1 and Bun 1.4.4 (29 Node tests and 996 Bun tests passed, 67 skipped). Scope, readability and Code Hygiene reviews found no issues in the changed lines.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
The agent guide index resolves --in with the same project lookup as view. Human and agent instructions show how to match the Groma and Backlog projects. Named guides stay independent of the current map.
<!-- SECTION:FINAL_SUMMARY:END -->
