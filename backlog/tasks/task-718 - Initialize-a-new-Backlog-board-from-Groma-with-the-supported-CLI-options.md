---
id: TASK-718
title: Initialize a new Backlog board from Groma with the supported CLI options
status: Done
assignee:
  - '@codex'
created_date: '2026-12-13T21:26:35Z'
updated_date: '2026-12-13T21:33:58Z'
field_updated_at:
  status: '2026-12-13T21:33:58.382Z'
  content: '2026-12-13T21:33:58.383Z'
labels: []
dependencies: []
references:
  - src/work/backlog-cli.ts
  - src/init-command.ts
modified_files:
  - test-bun/work-source-selection.test.ts
  - src/work/backlog-cli.ts
type: bug
ordinal: 751000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The terminal wizard and browser setup fail when Backlog 2.0 is installed but the project has no board. The command still includes two removed flags. Both products should work together on the first run.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 A new project can finish the shared setup from Groma with the installed Backlog CLI. The board keeps its project name, disables automatic browser launch and receives the managed instructions.
- [x] #2 Existing boards and installations hosted by Backlog still skip creation.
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
1. Reproduce the reported first-run failure with the installed Backlog command and check the public options in backlog init --help.
2. Cover the shared browser setup path with the existing isolated CLI fixture. Current wizard tests replace initialization and miss the removed options that make Backlog exit. Check the command sent when a named board needs creation, using the real setup adapter.
3. Drop the obsolete flags, then verify the terminal, browser and existing-board paths with temporary projects. Run the required repository checks.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
A new board failed from a real terminal and the regression showed two removed flags sent to backlog init. Checked the current CLI help and removed those options. Repeated setup with temporary projects from the terminal (Public library) and Chrome (City library). Both created named boards with the two instruction blocks and browser auto-open disabled. Reopening kept the config intact and the hosted path skipped initialization. All 29 focused tests passed. The full check passed with 29 Node and 998 Bun tests, 67 skipped. No changed-line hygiene findings. This restores the documented flow.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Groma can initialize a Backlog board again. Both setup screens now use supported noninteractive options. Verified new boards in Chrome and the terminal, existing boards and the hosted path.
<!-- SECTION:FINAL_SUMMARY:END -->
