---
id: TASK-735
title: Say actor in groma remove help, the launcher and the human guide
status: Done
assignee:
  - '@claude'
created_date: '2026-12-15T22:31:48Z'
updated_date: '2026-12-15T23:29:39Z'
field_updated_at:
  status: '2026-12-15T23:29:39.915Z'
  assignee: '2026-12-15T23:25:21.037Z'
  content: '2026-12-15T23:29:39.915Z'
labels: []
dependencies: []
modified_files:
  - src/write-commands.ts
  - src/welcome/model.ts
  - src/instructions.ts
  - docs/product-model.md
type: bug
ordinal: 768000
workflow_history:
  - at: '2026-12-15T22:31:49Z'
    status: To Do
  - at: '2026-12-15T23:25:21Z'
    from: To Do
    status: In Progress
  - at: '2026-12-15T23:29:39Z'
    from: In Progress
    status: Done
    checked: {ac: [1, 2, 3], dod: [1, 2, 3, 4]}
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
`groma add --help` declares "an actor" while `groma remove --help`, the launcher and the human guide's command list call the same thing "a person". TASK-253 renamed the add line and left its twin. A reader meets two words for one kind of element, and `groma add person` fails. The command argument and the agent guide say actor.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 `groma remove --help` names actors as "actor".
- [x] #2 The launcher's add and remove texts and the human guide's command list use "actor" where they list what a command takes.
- [x] #3 "ghost" stays where it names a drafted element.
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
1. Replace "person" with "actor" where a command's text lists what it takes: `groma remove --help` (src/write-commands.ts), the launcher's add and remove texts (src/welcome/model.ts), the human guide's command lists (src/instructions.ts: Overview add and remove lines, Authoring remove line), and the same remove list in docs/product-model.md named by the scoping notes.
2. Keep "ghost" and keep prose that explains what an actor is ("Person or outside system: groma add actor" in the Authoring guide, "People and outside systems" in docs/product-model.md). Leave docs/agent-instructions/ and the web add dialog untouched.
3. Tests: none added. Copy only; AGENTS.md says not to freeze prose. Verify by running `bun run cli remove --help`, `bun run cli instructions` and `bun run cli instructions authoring`, and by reading the launcher texts.
4. Run bun run check and codehygiene; commit.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Changed "person" to "actor" in seven command-list strings: `groma remove --help` (src/write-commands.ts), the launcher's add and remove texts (src/welcome/model.ts), the Overview guide's add and remove lines and the Authoring guide's remove line (src/instructions.ts), and the `groma remove <id>` sentence in docs/product-model.md, which the scoping notes list with the same remove wording. "actor" is the code's kind name (C4Kind in src/types.ts), the add command argument and the agent guide's term (docs/agent-instructions/structure.md).

Kept on purpose: "ghost" in every remove list; prose that explains what an actor is ("Person or outside system: groma add actor" in the Authoring guide, "People and outside systems" in docs/product-model.md); docs/agent-instructions/ and the web add dialog's "Person" option, which are outside this task.

No test added: copy only, and AGENTS.md says not to freeze prose.

Verification: `bun run cli remove --help` prints "Remove an actor, external, ghost, ..."; `bun run cli instructions` prints "groma add — declare an actor, ..." and "groma remove — take away an actor, an external, a ghost, ..."; `bun run cli instructions authoring` prints "Remove an actor, an external, a ghost, ..."; the launcher reads advancedCommands[].content verbatim (src/welcome/view.ts) and a bun import of advancedCommands prints "Declares an actor, ..." and "Removes an actor, external, ghost, ...". `bun run check` passed (Biome warnings only in untouched files; Node 29 pass; Bun 1006 pass, 67 skip, 0 fail). `bun run cli scan` left groma/ unchanged. codehygiene: write-commands.ts clean; instructions.ts line 23 dense_line skipped because it is guide prose inside a template literal and wrapping it would change the printed guide; model.ts finding is on untouched line 176.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
`groma remove --help`, the launcher's add and remove texts, the human guide's command lists (Overview add and remove, Authoring remove) and the matching remove sentence in docs/product-model.md now say "actor" instead of "person", the term the code, the add command argument and the agent guide use. "ghost" stays in every remove list, and prose that explains what an actor is stays as it was. Verified through the CLI output of `remove --help`, `instructions` and `instructions authoring`, the launcher's command model, and a passing `bun run check`; the scan left groma/ unchanged. No test added for copy.
<!-- SECTION:FINAL_SUMMARY:END -->
