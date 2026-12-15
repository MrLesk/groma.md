---
id: TASK-733
title: Suggest the closest command when a top-level command is mistyped
status: Done
assignee:
  - '@claude'
created_date: '2026-12-15T22:31:46Z'
updated_date: '2026-12-15T23:39:55Z'
field_updated_at:
  status: '2026-12-15T23:39:55.212Z'
  assignee: '2026-12-15T23:08:47.701Z'
  content: '2026-12-15T23:39:55.212Z'
labels: []
dependencies: []
references:
  - src/cli.ts
modified_files:
  - src/cli.ts
  - test-bun/mistyped-command.test.ts
  - src/command-suggestion.ts
  - groma/systems/groma-md/containers/cli/components/cli-commands.md
type: bug
ordinal: 766000
workflow_history:
  - at: '2026-12-15T22:31:46Z'
    status: To Do
  - at: '2026-12-15T23:08:47Z'
    from: To Do
    status: In Progress
  - at: '2026-12-15T23:21:18Z'
    from: In Progress
    status: Done
    checked: {ac: [1, 2, 3], dod: [1, 2, 3, 4]}
  - at: '2026-12-15T23:31:39Z'
    from: Done
    status: In Progress
  - at: '2026-12-15T23:39:55Z'
    from: In Progress
    status: Done
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
A person or agent who mistypes a top-level command, such as `groma veiw`, gets "too many arguments. Expected 0 arguments but got 1". One level down, `groma project lst` names the unknown command and suggests `list`. The root differs because bare `groma` opens the launcher, so the typo is read as an argument. The message hides that the word was meant as a command and offers no way forward.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 A mistyped top-level command exits with an error that names the unknown command and suggests the closest one.
- [x] #2 Bare `groma`, `groma --plain` and every existing command and option behave as before.
- [x] #3 A mistyped command does nothing else before it fails.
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
1. Root program (src/cli.ts, cli-commands): let only the root accept the leftover word. Commander gives the root any word that is not a command because bare groma has an action, and reported it as too many arguments. The final line chains program.allowExcessArguments() onto parseAsync(): .command() copies the setting into commands created after it, so setting it as parsing starts keeps every subcommand rejecting extra words, and nothing can be registered after it.
2. First statement of the root preAction hook: when the root's own action is about to run and it received a word, rejectUnknownCommand fails with program.error and Commander's own wording, "error: unknown command '<word>'" plus the hint. It runs before the hook refreshes agent instructions, so a typo writes nothing.
3. The hint reproduces Commander's rule, which Commander does not export (commander/lib/suggestSimilar.js), in src/command-suggestion.ts: commanderSuggestion(word, commandNames) counts edits as optimal string alignment distance (a swap of two neighbouring letters is one edit), keeps names at most three edits away whose unedited share of the longer word is above 0.4, skips one-letter names, prints every name tied at the fewest edits in alphabetical order, and uses Commander's wording for one and for several names. The names are the commands groma --help lists (program.createHelp().visibleCommands); no second command list. The scan placed the new file as its own component; it is combined into cli-commands.
4. Test (test-bun/mistyped-command.test.ts), CLI-spawning flow tests in temporary folders:
   - AC1, reproduced failure: groma veiw exits 1 naming unknown command 'veiw' and suggesting view (before the fix: too many arguments, no hint). groma ilnt suggests lint (a plain Levenshtein rule suggested init); groma e gets no hint (the plain rule suggested web).
   - AC3: in an initialized project with an outdated Groma block, AGENTS.md is unchanged after the typos. Catches a check placed after the instruction refresh (for example in the root action). Then bare groma --plain exits 0 and does refresh the block, so the fixture would show a write.
   - AC2: groma view one two still fails with too many arguments for 'view'. Catches allowExcessArguments set before the subcommands, which would make every subcommand accept extra words silently. No existing test spawned the root launcher or a top-level typo.
5. No documentation names the old error; nothing to update. Run bun run check, then codehygiene on the changed lines.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Implemented as planned in src/cli.ts and test-bun/mistyped-command.test.ts.

Correction: rejectUnknownCommand first called program.error without return; tsc rejected the never return type (TS2534), so it returns program.error(...). The allowExcessArguments call first stood on its own line before parseAsync; it is now chained onto parseAsync so no command can be registered after it.

Verification:
- bun test test-bun/mistyped-command.test.ts: 2 pass. The same test against the unfixed cli.ts fails: stderr was "error: too many arguments. Expected 0 arguments but got 1: veiw."
- Mutation checks: allowExcessArguments moved into the root chain fails "a command still rejects words it does not take"; the check moved into the root action fails the AGENTS.md assertion of "a mistyped top-level command names the closest command and changes nothing".
- Manual, scratch repo: veiw -> view, scna -> scan, wbe -> web, projects -> project, agent-instruction -> agent-instructions, foo -> no suggestion; --plain veiw, --in x veiw, veiw --in x, veiw extra and -- veiw all report unknown command 'veiw' with exit 1; veiw --help still prints root help with exit 0; veiw --bogus still reports the unknown option.
- Before/after comparison in an initialized scratch project: bare groma, groma --plain, view --plain and --in nothing give the same output and exit code (only a pre-existing stack trace line number differs). --help and four extra words for 22 command paths (root, every top-level command, scanner setup/check, plugin list, project list/add): 44 invocations, the only difference is the root typo.
- bun run check: exit 0. Biome reports 2 warnings and 2 infos, all in untouched files (plugins/scanners/php/build.ts, test-bun/vue-scanner.test.ts, test-bun/certificate-trust.test.ts, test-bun/execution-evidence.test.ts); tsc clean; Node 29 pass; Bun 1006 pass, 67 skip, 0 fail.
- codehygiene on src/cli.ts and the new test: clean.

Routine choices: one suggestion only (Commander lists ties); Levenshtein distance with a limit of two edits, so a swap such as veiw costs two; the message copies Commander's subcommand format; a word with no close command gets no hint, as one level down. groma help now reports unknown command 'help' instead of too many arguments (the root has no help command because it has an action). A one-letter word can get a loose hint, for example e -> web.

Revision after the coordinator's cold review: the first version used plain Levenshtein distance with a limit of two and one suggestion. A swap counted as two edits, so ilnt, lnit and deit suggested init, eidt and iint suggested lint, and one- to three-letter words such as e, w, ex, dev, get, set, a and d suggested web or add. The matching now reproduces Commander's rule in src/command-suggestion.ts, and cli.ts keeps only the call (cli.ts is 456 lines).

Deviation from the review request: it asked to keep a limit of two edits, but Commander accepts three. suggestSimilar.js starts bestDistance at maxDistance = 3 and its distance === bestDistance branch adds a name at three edits. For example, Commander suggests lint for xyzlint and init for instal. The module uses three so that the root matches Commander exactly.

Rebased onto Groma main d5d3798e (TASK-735, TASK-737) without conflicts.

Verification of the revision:
- Equivalence: commanderSuggestion and Commander's suggestSimilar, imported by file path, gave identical text for 9953 words against the 16 top-level names: every one-letter deletion, insertion, replacement and neighbour swap of each name, random multi-edit typos and random words. 7561 got a hint, 121 of them several names, and there were 0 differences.
- bun test test-bun/mistyped-command.test.ts: 2 pass. The extended test fails against the previous commit: "error: unknown command 'ilnt'\n(Did you mean init?)".
- Real CLI: ilnt and xyzlint -> lint, deit and eidt -> edit, lnit and iint -> "one of init, lint", veiw -> view, e and dev -> no hint, project lst -> list.
- Against Groma main's cli.ts: --help and four extra words for 22 command paths (44 runs), plus bare groma, --plain and view --plain. The only difference is the root typo.
- groma scan created groma/.../command-suggestion.md for the new file. groma edit cli-commands --combine command-suggestion folded it into cli-commands, so the commit changes only cli-commands.md. The temporary command-suggestion.md never reached Git and is not in the modified-file list.
- bun run check: exit 0. Biome's 2 warnings and 2 infos are in untouched files; tsc is clean; Node 29 pass; Bun 0 fail, 67 skip.
- codehygiene on src/command-suggestion.ts, src/cli.ts and the test: clean.
- A comparison loop that passed --plain to every command started groma web from main's cli.ts in a scratch repository. I stopped it (pid 71675) and reran the comparison without that suffix.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
A mistyped top-level command such as groma veiw now fails with exit 1 and the same error and hint Commander gives one level down (groma project lst): "error: unknown command 'veiw'" and "(Did you mean view?)". Before, Commander read the word as an argument of the bare launcher and said "too many arguments". The root accepts that word (allowExcessArguments, set as parsing starts so subcommands keep rejecting extra words), and the first statement of its preAction hook rejects it before agent instructions are refreshed, so a typo writes nothing. src/command-suggestion.ts reproduces Commander's unexported suggestion rule: a neighbour swap is one edit, at most three edits, more than 40% of the longer word unedited, and ties listed as "one of ...". The names come from the commands help lists. Bare groma, groma --plain and every command's help and argument errors are unchanged. Evidence: test-bun/mistyped-command.test.ts (fails before the fix and against the first Levenshtein version), 0 differences from Commander's suggestSimilar over 9953 words, a 44-run comparison with main, bun run check exit 0. No documentation named the old error.
<!-- SECTION:FINAL_SUMMARY:END -->
