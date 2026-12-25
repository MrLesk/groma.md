# Inspecting a scan

A scan reports evidence: source files, symbols, source roots, and inferred
placement. Its first result is not the finished architecture. Run the scan and
read the result before proposing components, then read enough source to
identify responsibilities, collaborations, and reasons to change. Directories,
imports, and projects are evidence, not architecture.

When a human asks only to inspect or explain a scan, stop after reading. Do not
add descriptions, actors, flows, groups, or relationship rows.

## Commands

| Command | Target | Result |
| --- | --- | --- |
| `groma scan` | none | Scans the repository and updates the stored architecture. Prints `ok` and a summary, not the architecture. While no element has a description or an overview, a single scan ends with `First scan. Ask your coding agent to curate this architecture.` |
| `groma find <words...> --plain` | words about a feature | Finds elements and flows containing every word as a case-insensitive literal substring. Matches on ID or title rank first, then description or group name, then overview or flow actions. The last field needed determines rank. Ties sort by ID. Rows give the ID, kind, title, parent and first owned file, plus matching text when needed. Use `--max-count`, `--skip` or `--count`. No matches exits 1. A partial map can miss real code. |
| `groma view --plain` | none | Shows the project and complete levels of its parts with connections, actors, external systems, flows and drafts. On an uncurated first scan it reports containers and directs you to source files. Does not scan. |
| `groma view --changed [revision]` | a Git commit, defaulting to `HEAD` | Compares the commit with the working tree, including staged, unstaged and untracked files that Git does not ignore. Prints plain text without scanning or writing files. |
| `groma view <id> --plain` | an element or group ID | Shows its parts, files and connections. Open an ID with a part count to see what is inside. Does not scan. |
| | a flow ID | Prints the flow's title, description, and overview, then its steps numbered in order. Does not scan. |
| `groma view <target>` | an element ID: actor, external system, system, container, or component | Without `--plain`, prints that complete Markdown record, including its Code references. Does not scan. |
| | a flow ID | Prints the flow record with its steps. |
| | a draft ID | Prints the draft's outcome and the elements it touches. |
| | an exact repository-relative source file | Prints the owning component's ID, kind, title, and parent, the file connections of map relationships split into incoming and outgoing, and the command for the owner's complete record. Rows between files of one component are not listed; `groma view <owner-id> --plain` lists relationships that name the owner element. |
| `groma plugin list` | none | Lists the plugins `config.json` lists and whether this computer has them. |
| `groma lint` | none | Lists broken file links and detached rows from saved Markdown, then possible duplicate logic from current scanner evidence. |

A relationship line reads `source -> target | description | technology`, with
a trailing `| draft` on a draft relationship. The overview lifts each end to
its actor or system; a drill-down names the stored endpoints, which can sit
below the listed children. A flow step reads `n. source -> target | action`
and names the element IDs at its ends. At a superproject root, a
`<key>::<id>` target that the combined map does not show answers with that
project's local IDs; follow them with `groma --in <key> view <id> --plain`.

`groma view <target>` accepts the targets above and a group ID, which prints
the group's record. `project` and `relation` are `groma edit` targets, not
`groma view` targets.

A target with no record exits non-zero and prints one reason, which separates a
mistyped name from a coverage gap:

| Reason | Meaning |
| --- | --- |
| `unknown target: <target>; not a repository file` | Neither a stored ID nor a repository file, which is tracked or, unless `useGitignore` is false, untracked and not ignored: usually a typo. |
| `no owner: <file>; excluded by config.json pattern <pattern>` | That global pattern hides the file from every scanner, and no scanner's own list restores it. |
| `no owner: <file>; excluded for <scanner> by config.json pattern <pattern>` | That scanner selects the file, but that pattern in its exclusions, the global list followed by its own, hides it from that scanner. |
| `no owner: <file>; no enabled scanner reads it` | No enabled scanner selects the file for analysis, so no scan can own it. |
| `no owner: <file>; read by <scanners> and waiting for a scan, so run groma scan` | Those scanners select the file, their exclusions keep it, and no scan has given it an owner since it appeared or was detached. |
| `no owner: <file>; <scanner> could not list its sources: <error>` | That scanner's listing failed, so it may or may not read the file; its error's first line follows. When other scanners read the file, it follows the waiting-for-a-scan reason. |

On a terminal, `groma view` without a target and `groma web` scan and open
interactive maps for a human.

## Review a change

Run `groma view --changed` before committing, or `groma view --changed main`
to include changes already committed on your branch. Each added, modified or
removed component appears once with its ID, title, saved description and the
status of each changed source file. Editing the component itself also counts,
even when its source files are unchanged. Use the browser map to compare
relationships.

Unowned files follow the components with their Git status and the same
reason as `groma view <file>`. Each component with its files counts as one
item for paging and `--count`. Each unowned file counts as one more.

## Paging

Plain map and element pages fit within 10,000 bytes and 120 lines. They include whole levels when possible. Use the printed next command for wider levels and longer lists.

A plain list normally prints one page of 50 items and ends with the printed range, the
total, and the exact command for the following items. Complete output has no
footer.

| Option | Effect |
| --- | --- |
| `--max-count <n>` | print at most n items, as in `git log` |
| `--skip <n>` | leave out the first n items |
| `--count` | print only the number of items, as in `grep -c` |

`groma view --plain`, `groma view <id> --plain`, `groma view <draft-id>`,
`groma view <source-file>`, `groma lint`, `groma scanner discover`, and
`groma plugin list` page their items. A `groma view` page repeats the element,
flow, owner, or draft it describes; consecutive pages, read in order, print the
complete answer once. `groma scan` counts findings and shows up to five
unresolved links per project. Run `groma lint` for the full list and
`groma agent-instructions relationships` for repair commands. The complete Markdown record of
`groma view <id>` and every `--json` result stay whole.

## Scanner coverage

Each scanner reads only its own languages from Git's tracked and unignored
untracked files, and applies its own default exclusions. Files that no enabled
scanner covers are not inspected. Do not assume an uncovered file was read, and
do not create a component for it by hand. Report the coverage gap to the human.
