---
id: TASK-717
title: Refresh older Groma agent instructions at startup
status: Done
assignee:
  - '@codex'
created_date: '2026-12-13T18:45:21Z'
updated_date: '2026-12-13T18:57:14Z'
field_updated_at:
  status: '2026-12-13T18:57:14.698Z'
  content: '2026-12-13T18:57:14.698Z'
labels: []
dependencies: []
references:
  - src/agent-instructions.ts
  - src/cli.ts
modified_files:
  - test-bun/first-scan-curation.test.ts
  - src/cli.ts
  - src/agent-instructions.ts
  - docs/product-model.md
type: enhancement
ordinal: 750000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Agents can keep following outdated commands after a CLI upgrade because project guidance is only rewritten during setup. Refresh the installed Groma block when a user or agent starts the CLI in that project.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Startup in the selected project refreshes older managed Groma blocks in AGENTS.md and CLAUDE.md using the same guidance as init.
- [x] #2 Current or newer instructions, unrelated text and the other product's block are preserved.
- [x] #3 Startup does not register missing blocks, create instruction files, commit changes or change normal command output.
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
1. Use one embedded instruction version for setup and startup. Upgrade complete, older or unversioned Groma blocks in the selected project, leaving unrelated text and newer versions unchanged.
2. The requested startup rule was absent from setup tests. Exercise real CLI commands to catch stale or downgraded guidance, writes to the wrong project and edits to inline marker examples.
3. Document the startup behavior, run project checks and verify both CLIs on a shared file.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
The startup test failed before the change and exposed a second issue with inline marker examples. Both cases now pass. Restored nested scanner dependencies and a Git index for the isolated test copy. bun run check passed with 29 Node and 997 Bun tests passing, 67 skipped, and zero failures. The CLI build, file-level lint, type check, focused tests and Code Hygiene passed. Both compiled CLIs updated a shared file in either order. Verified --in isolation, CRLF, symlinks, clean JSON, no staging, no write on repeat, missing files and boundaries. Copies of both repository instruction files retained every byte outside the two managed sections.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Groma now versions its project instructions separately from the CLI release. Startup refreshes older or unversioned Groma sections already present in the selected project. Explicit setup still controls registration. Current and newer guidance stays unchanged.
<!-- SECTION:FINAL_SUMMARY:END -->

## Questions & answers

<!-- SECTION:QUESTIONS:BEGIN -->
### Q1

Asked 2026-12-13T18:52:26Z by @codex

> Should startup upgrade managed blocks that predate version markers?

Answered 2026-12-13T18:52:27Z by @alex

> Yes, upgrade unversioned managed blocks too.

### Q2

Asked 2026-12-13T18:52:29Z by @codex

> Should updates follow the instruction version or the CLI release version?

Answered 2026-12-13T18:52:30Z by @alex

> Update only when the embedded instructions change.
<!-- SECTION:QUESTIONS:END -->
