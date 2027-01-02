---
id: TASK-788
title: Open the completed task diff after a GitHub squash merge
status: Done
assignee:
  - '@codex'
created_date: '2026-12-28T19:50:50Z'
updated_date: '2026-12-28T19:58:07Z'
field_updated_at:
  content: '2026-12-28T19:58:07.995Z'
  status: '2026-12-28T19:58:07.995Z'
labels: []
dependencies: []
references:
  - src/history/revisions.ts
  - src/viewers/source/diff.ts
  - https://github.com/MrLesk/groma.md/pull/264
modified_files:
  - test-bun/work.test.ts
  - src/history/revisions.ts
  - docs/agent-instructions/backlog.md
type: bug
ordinal: 808000
workflow_history:
  - at: '2026-12-28T19:50:53Z'
    status: In Progress
  - at: '2026-12-28T19:58:07Z'
    from: In Progress
    status: Done
    checked: {ac: [1, 2], dod: [1, 2, 3, 4]}
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The task pane cannot find completed tasks after GitHub appends a pull request number to their commit subject. Affected example on main is TASK-690 at 5631a037.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 A completed task opens the latest matching commit against its parent with either the exact subject or GitHub’s trailing numeric pull request number.
- [x] #2 A longer title or non-numeric suffix cannot select another change.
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
Keep the exact subject lookup and allow a single numeric squash suffix. The task diff flow only covers ordinary commits. Use a temporary Git repository to show that a real squash commit is selected over a later similar title, and that unrelated changes do not match. Document the convention.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
The original lookup missed TASK-690 at 5631a037 and selected an older exact subject in the regression repository. The task diff now selects the later squash commit and its actual parent, ignoring longer names and non-numeric suffixes. The existing mounted-project test still exercises the exact subject. All 10 work tests and bun run check passed. Readability findings concerned only existing tag parsing. The contributor’s proposed task number 746 belongs to different work on main.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Completed tasks now open the change that GitHub squash merged. Only the exact subject and the numeric pull request suffix match.
<!-- SECTION:FINAL_SUMMARY:END -->
