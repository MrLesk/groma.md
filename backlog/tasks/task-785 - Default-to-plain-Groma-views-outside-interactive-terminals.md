---
id: TASK-785
title: Default to plain Groma views outside interactive terminals
status: Done
assignee:
  - '@codex'
created_date: '2026-12-26T21:41:07Z'
updated_date: '2026-12-26T21:51:56Z'
field_updated_at:
  status: '2026-12-26T21:51:56.713Z'
  assignee: '2026-12-26T21:41:16.417Z'
  content: '2026-12-26T21:51:56.713Z'
labels: []
dependencies: []
references:
  - src/cli.ts
  - src/agent-instructions.ts
  - src/plain-world.ts
  - src/plain-overview.ts
modified_files:
  - test-bun/plain-view.test.ts
  - test-bun/first-scan-curation.test.ts
  - src/cli.ts
  - src/plain-world.ts
  - src/plain-overview.ts
  - src/agent-instructions.ts
  - AGENTS.md
  - docs/agent-instructions/inspect.md
  - docs/agent-instructions/index.md
  - docs/agent-instructions/backlog.md
  - docs/agent-instructions/draft.md
  - docs/agent-instructions/structure.md
  - docs/agent-instructions/describe.md
  - docs/agent-instructions/relationships.md
  - docs/product-model.md
  - docs/component-markdown.md
  - src/instructions.ts
ordinal: 806000
workflow_history:
  - at: '2026-12-26T21:41:08Z'
    status: To Do
  - at: '2026-12-26T21:41:16Z'
    from: To Do
    status: In Progress
  - at: '2026-12-26T21:51:56Z'
    from: In Progress
    status: Done
    checked: {ac: [1, 2, 3], dod: [1, 2, 3, 4]}
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Agents and scripts should be able to follow a flow or inspect a part without adding an output flag to every call. They also need an explicit way to read the full saved Markdown.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 When either standard input or output is not a terminal, groma view uses plain output by default for the map, parts, groups and flows. Interactive defaults and explicit --plain remain available.
- [x] #2 groma view <id> --markdown returns the complete stored record, including the original metadata and body. File and draft lookups keep their supported results.
- [x] #3 The installed agent instructions, guides, CLI help and suggested commands distinguish the plain default from the full Markdown record.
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
1. Choose output at the view command using the existing check for interactive input and output. Reuse the plain map and record readers. Keep the terminal map and terminal record defaults, plus --plain. Use --markdown to request the full record.
2. Update the versioned project instructions, agent guides, help, contract and follow-up commands. Keep Markdown storage, C4 boundaries and the meaning of flows unchanged.
3. Verify with the current flow fixture, interactive and redirected calls and bun run check. The user wants plain non-interactive reads and an exact Markdown option. Existing flow assertions call the renderer with a boolean, so they miss a CLI returning Markdown by default or dropping metadata on --markdown. Exercise those same assertions through the CLI. Keep the file-owner command assertion pointing to a complete record. Existing setup tests only expect the old command and refresh an ancient block. Update them to cover usage without --plain and refresh from the previous instruction version.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Before the change the command printed the Markdown header, and the owner link and installed instructions still used the old commands. The updated tests failed on those paths, then all 17 focused tests passed. The CLI test trims the trailing newline only for parsing numbered steps and compares the full Markdown with the unmodified file. With the flow fixture I checked all four combinations of terminal input and output, both flags, paging, file owner, group and component reads. Only two terminal streams select the interactive default. tui-test opened the terminal map and entered a part. The display choice uses existing data and keeps the Markdown and architecture model unchanged.

Verified that implicit and explicit plain output match for unpaged map, element, flow and path lookups. The follow-up commands now use the same short form in both. Inspected view --help and the shipped guides. Setup refreshes the 2.0.0 block to 2.1.0, preserving surrounding text. The CLI owns mode selection and existing renderers own the answers. No new storage or architecture relationships were needed. The final bun run check passed with Node 26.12.1 and Bun 1.5.0 (26 Node and 1,102 Bun tests passed, 68 skipped, no failures). Existing lint warnings are outside changed lines. Code hygiene reported no issues on changed lines. git status --short groma/ was clean.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Agents can open the map and follow a part or flow with groma view without adding --plain. Use groma view <id> --markdown for the saved record. Both interactive defaults stay the same. CLI tests cover numbered steps and the exact record, and manual terminal checks covered redirection and the terminal map.
<!-- SECTION:FINAL_SUMMARY:END -->
