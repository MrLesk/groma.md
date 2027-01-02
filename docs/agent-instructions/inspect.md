# Inspecting a scan

A scan reports evidence: source files, symbols, source roots, and inferred
placement. Its first result is not the finished architecture. Run the scan and
read the result before proposing components, then read enough source to
identify responsibilities, collaborations, and reasons to change. Directories,
imports, and projects are evidence, not architecture.

When a human asks only to inspect or explain a scan, stop after reading. Do not
add descriptions, actors, flows, groups, or relationship rows.

## Commands

These examples assume a non-interactive shell. When either input or output
is redirected, `groma view` prints plain text without scanning. In an
interactive terminal, use `--plain` for the same result. Otherwise a bare
`groma view` opens the terminal map and a record ID prints its Markdown.

| Command | Target | Result |
| --- | --- | --- |
| `groma scan` | none | Scans the repository and updates the stored architecture. Prints `ok` and a summary, not the architecture. While no element has a description or an overview, a single scan ends with `First scan. Ask your coding agent to curate this architecture.` |
| `groma find <words...>` | words about a feature | Finds elements and flows containing every word as a case-insensitive literal substring. Matches on ID or title rank first, then description or group name, then overview or flow actions. The last field needed determines rank. Ties sort by ID. Rows give the ID, kind, title, parent and first owned file, plus matching text when needed. When the map includes drafted parts, element rows also show `Draft`, `Observed` or `Virtual`. Use `--max-count`, `--skip` or `--count`. No matches exits 1. A partial map can miss real code. |
| `groma view` | none | Shows the project and complete levels of its parts with connections, actors, external systems, flows and drafts. On an uncurated first scan it counts only observed components and lists their containers and any drafts. Check the source before linking an approved part to code with `groma accept <part-id> <file>`. |
| `groma view --changed` | zero, one or two commits | Shows changed components and their files, then files without an owner. Defaults to HEAD against the working tree. One commit replaces HEAD. Two commits compare the first to the second. |
| `groma view <id>` | an element or group ID | Shows its parts, files and connections. Open an ID with a part count to see what is inside. |
| | a flow ID | Prints the flow's title, description, and overview, then its steps numbered in order. |
| | a draft ID | Prints the whole page that `groma draft` takes back. |
| `groma view <path>` | an exact repository-relative source file | Shows the owner's ID, kind, title and parent, plus its technology and description when set. Lists the file's incoming and outgoing connections across components and the command for the owner's full record. Use `groma view <owner-id>` for the owner's relationships. |
| `groma view <id> --markdown` | an element, group, flow or draft ID | Prints the complete saved Markdown, including metadata and links. For a part, group or flow that exists only in a draft, this prints the draft page. |
| `groma plugin list` | none | Lists the plugins `config.json` lists and whether this computer has them. |
| `groma lint` | none | Lists broken file links and detached rows from saved Markdown, then possible duplicate logic from current scanner evidence. |

For a review before committing, run `groma view --changed` or
`groma view --changed HEAD~2`. Both include staged, unstaged and untracked
files that Git does not ignore. To review a committed change independently
of local edits, run `groma view --changed HEAD~1 HEAD`. A changed component
record counts even when none of its files changed. Each component stays
with its files when paging. `--count` counts components and unowned files.
The command does not scan or refresh agent instructions.

A trailing `draft:<draft-id>` marks a part, connection, or flow that only that
draft plans, so no code for it exists yet. A relationship line reads
`source -> target | description | technology`. The overview lifts each end to
its actor or system; a drill-down names the stored endpoints, which can sit
below the listed children. Under a relationship heading, `none recorded`
means the map stores no matching relationship. The code may still have
calls or dependencies that the map does not show.

A flow step reads `n. source -> target | action`
and names the element IDs at its ends. At a superproject root, a
`<key>::<id>` target that the combined map does not show answers with that
project's local IDs; follow them with `groma --in <key> view <id>`.

`groma view` does not accept the `groma edit` targets `project` and `relation`.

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

Plain views of the map, parts, groups, flows and source files support paging,
as do `groma lint`, `groma scanner discover` and `groma plugin list`. Each
view page repeats the element, flow or owner it describes. Consecutive pages
show each item once. `groma scan` counts findings and shows up to five
unresolved links per project. Run `groma lint` for the full list and
`groma agent-instructions relationships` for repair commands. The complete record from
`groma view <id> --markdown`, draft pages and `--json` results stay whole.

## Scanner coverage

Each scanner reads only its own languages from Git's tracked and unignored
untracked files, and applies its own default exclusions. Files that no enabled
scanner covers are not inspected. Do not assume an uncovered file was read, and
do not create a component for it by hand. Report the coverage gap to the human.
