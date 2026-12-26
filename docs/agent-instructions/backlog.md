# Backlog task links

When the `backlog` CLI is available and you work on a Backlog task, keep the
task's planning references and changed files current. References attach planned
work before editing starts; modified files attach actual work through their
current component owners. Routine code work does not require a full scan and
curation cycle.

## Select the project

Run `backlog agent-instructions` for the task workflow. In a superproject,
match the checkout in `groma project list` and `backlog workspace list`.
The keys may differ. Use each tool's selector on every command for that child.

```bash
groma --in <groma-key> agent-instructions
backlog --project <backlog-key> agent-instructions
groma --in <groma-key> view <element-id> --plain
backlog --project <backlog-key> task view <task-id> --plain
backlog --project <backlog-key> task edit <task-id> --add-ref <element-id>
```

For work owned by the root, omit `--in` and use `backlog --project .`.
Store the local element ID or path relative to the owning project. Combined
map prefixes such as `storefront::` belong only to the viewer.

## Commands

| Command | Target |
| --- | --- |
| `backlog task create "<title>" --ref <reference>` | link planned work to an element ID, a flow ID or an exact source path |
| `backlog task view <task-id> --plain` | read the current modified files and references |
| `groma view <element-id> --plain` | inspect the saved element and its relationships without scanning |
| `backlog task edit <task-id> --modified-file <path>` | repository-relative paths; the flags replace the complete list |
| `backlog task edit <task-id> --add-ref <reference>` or `--remove-ref <reference>` | exact element IDs, flow IDs or repository-relative source files for architecture links; other values remain context |
| `groma view <source-file>` | an exact repository-relative source file; prints its owning component's ID and the file's relationships |

When planning, reference the intended elements or their exact source files.
Element IDs also link actors, systems, drafted parts, and architecture-only work.
A flow ID, listed under Flows by `groma view --plain`, links work on a whole
scenario: the task opens that flow's walkthrough and places no pin.
Titles, group IDs, and issue URLs remain context. A file only maps once
the loaded architecture records its owner. A task reference cannot assign an owner.

Keep the paths the task actually changed. When Git confirms a rename, the live map
follows the file to its current owner within that project. Deleted or ambiguous
paths do not create new links. The task and its change history keep the original paths.

For a completed task, the map compares its latest matching commit with that
commit's parent. Use `<task-id> - <task title>` as the commit subject or pull
request title. The map recognises the `(#123)` suffix GitHub adds on squash merge.

To check the link, select the element and open Tasks on the map in
`backlog browser` or in `groma web --no-scan` with the Backlog plugin enabled.

## After each file change

1. Read the task with `backlog task view <task-id> --plain` before changing
   code.
2. Immediately after changing a repository file, and before changing another
   file, record its path. Preserve every existing entry and append each newly
   changed path, one flag per file in the order the files were first changed.
3. Modified source files already link their current owners. Add an element ID
   only for affected architecture scope not covered by those files.

```bash
backlog task edit <task-id> \
  --modified-file <previous-path> \
  --modified-file <new-path>
```

Use the Backlog CLI; do not edit task Markdown directly. Do not wait until
testing or task completion to record these links.

## After a structural command

Structural commands print `ok`, then the target ID, then their
completed writes:

- `created:`, `changed:`, or `removed:` names a repository-relative
  architecture path.
- `affected:` names an element whose document was written or removed, or a part
  that the stored draft plans.
- `replaced: <absorbed-id> -> <surviving-id>` means a combine or an accept
  removed the absorbed element into the survivor, or a rename replaced the old ID with the
  new one. Either way, remove the old reference and add the new one.

Moves report both paths and keep the same ID. Group commands report the group
records they wrote and the member IDs. groma.md does not save these results as ID aliases or operation history.

Immediately after a structural command, before any further change, record all
its created, changed, and removed paths in one Backlog update. Preserve the
complete existing modified-file list and append paths not already recorded.
Add the affected IDs that survive. For each replacement, remove the absorbed
ID and add the surviving ID:

```bash
backlog task edit <task-id> \
  --modified-file <previous-path> \
  --modified-file <created-or-changed-path> \
  --modified-file <removed-path> \
  --add-ref <surviving-id> \
  --remove-ref <absorbed-id>
```

Repeat `--modified-file`, `--add-ref`, and `--remove-ref` as needed.
