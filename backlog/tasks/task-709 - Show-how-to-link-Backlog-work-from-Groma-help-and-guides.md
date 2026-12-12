---
id: TASK-709
title: Show how to link Backlog work from Groma help and guides
status: Done
assignee:
  - '@codex'
created_date: '2026-12-12T00:40:38Z'
updated_date: '2026-12-12T00:43:48Z'
labels: []
dependencies: []
references:
  - src/cli.ts
  - src/instructions.ts
  - docs/agent-instructions/backlog.md
modified_files:
  - src/cli.ts
  - src/instructions.ts
  - docs/agent-instructions/index.md
  - docs/agent-instructions/backlog.md
type: docs
ordinal: 743000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
People and agents starting from Groma need to find the work source, select the same project in each CLI and attach a task without confusing a combined map ID with an ID stored in a project.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 CLI help and the human overview lead to the optional Backlog workflow and a read-only way to inspect a reference.
- [x] #2 The agent guide covers project selection, planned references at creation or edit, and retaining paths when recording actual edits.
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
1. Check the shipped commands and exercise element, file and task reads from a nested project in a temporary workspace.
2. Connect CLI help, the human guide and agent guidance using the existing commands. Check their output, run the scoped commands and run repository checks.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Checked --help, instructions overview, agent-instructions and the backlog guide from the source CLI. Matched Storefront Web using both project lists, checked the owner of src/App.tsx, followed its draft ID and inspected STORE-1. Confirmed creation, edit and plugin flags against their help. bun run check passed with 29 Node and 994 Bun tests, 67 skipped. Reviewed Markdown and the Code Hygiene report.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Added the optional Backlog workflow to CLI help and human and agent guides. The guides distinguish a local element ID from a combined map address and show both project selectors.
<!-- SECTION:FINAL_SUMMARY:END -->
