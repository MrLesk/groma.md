---
id: TASK-745
title: Show a bounded architecture overview and guide agents from the first scan
status: Done
assignee:
  - '@codex'
created_date: '2026-12-16T07:35:16Z'
updated_date: '2026-12-16T07:58:16Z'
field_updated_at:
  status: '2026-12-16T07:58:16.322Z'
  content: '2026-12-16T07:58:16.322Z'
labels: []
dependencies: []
modified_files:
  - test-bun/first-scan-curation.test.ts
  - src/agent-instructions.ts
  - AGENTS.md
  - src/plain-overview.ts
  - groma/systems/groma-md/containers/cli/components/plain-overview.md
  - src/plain-world.ts
  - src/cli.ts
  - docs/agent-instructions/inspect.md
  - groma/systems/groma-md/containers/cli/components/architecture-view-model.md
  - test-bun/plain-view.test.ts
ordinal: 778000
workflow_history:
  - at: '2026-12-16T07:35:16Z'
    status: To Do
  - at: '2026-12-16T07:38:03Z'
    from: To Do
    status: In Progress
  - at: '2026-12-16T07:58:16Z'
    from: In Progress
    status: Done
    checked: {ac: [1, 2, 3, 4, 5], dod: [1, 2, 3, 4]}
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
A first scan gives agents raw names with little context. Large maps can fill a conversation before the agent reaches a relevant part. The tested introduction and plain pages should direct readers to the source or a useful part of the map.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Use the tested B4 block in the managed instructions. Keep surrounding text and the guide for safe curation.
- [x] #2 On an uncurated first scan show the tested notice, part counts, container names and the command for curation.
- [x] #3 Plain map and element pages stay within 10,000 UTF-8 bytes and 120 lines. Show whole levels where they fit, shorter labels at the boundary, and counts and drill-down commands where more detail remains.
- [x] #4 List people, external systems, relationships and flows with bounded output. Preserve paging and counts and offer groma find for lookup by words.
- [x] #5 Verify the CLI on small, uncurated and large maps. Keep stored architecture unchanged when reading.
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
Install the tested managed text. Keep existing list windows and use the saved graph to fit complete levels, show a scan-only notice and let readers drill into groups. Check real fixtures and generated scale cases.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Installed the tested managed block and first-scan guidance. Plain views measure complete levels and page overflow. The 400-component copy returned 96 lines and 9,743 bytes. Opened billing, billing-admin and its payouts group, and verified a 125-record wide level with multibyte descriptions. Fixed duplicate headings, child links and guide formatting after Neon and Carbon reviews. Full check passed with 1,028 tests and 67 environment skips. Hygiene flagged only the managed study text.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Installed the tested managed block and first-scan guidance. Plain views measure complete levels and page overflow. The 400-component copy returned 96 lines and 9,743 bytes. Opened billing, billing-admin and its payouts group, and verified a 125-record wide level with multibyte descriptions. Fixed duplicate headings, child links and guide formatting after Neon and Carbon reviews. Full check passed with 1,028 tests and 67 environment skips. Hygiene flagged only the managed study text.
<!-- SECTION:FINAL_SUMMARY:END -->
