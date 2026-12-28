# groma.md documentation

groma.md keeps architecture in Git as Markdown you can read and one C4 world you
can walk. Solid boxes exist. Dashed boxes are drafts. groma.md writes architecture
records as a strict OKF v0.3 application profile.

`groma init` starts by creating the Git repository when needed, then sets the
project name and storage root. It uses the visible `groma/` directory by
default or the hidden `.groma/` directory when selected. When `config.json`
lists Backlog.md, its CLI is available and Backlog.md is not
yet initialized, the same command initializes Backlog.md and writes its
AGENTS.md CLI nudge. Existing Git and
Backlog.md projects stay unchanged. Running it again edits the current project
name, keeps the chosen root, refreshes groma.md's managed agent instructions,
and [moves an older project to OKF 0.3](component-markdown.md#bundle-and-project-profile).

Interactive setup adds Backlog.md for tasks when its CLI is installed, and
otherwise offers to install it, with yes preselected. Adding it writes it to
`config.json` and initializes Backlog.md. The browser setup shows it in its own
Tasks section above the scanners. A step that fails is reported and setup
continues. When the
architecture has no observed components, it can run the first scan and open
either viewer. A project that already has them keeps its choices: running
`groma init` again adds no Backlog.md and no scanner, and
[`groma plugin add`](config.md#commands) adds either one later. The terminal
setup from `groma view` and the browser setup page from `groma web` use the
same repository initialization. The resulting `project.md` belongs to the
project owner.

Without a terminal, pass both values explicitly. This form also initializes
Git when needed, and Backlog.md when `config.json` already lists it:

```bash
groma init "Shop" --directory groma
```

## See

`groma scan` updates Markdown from this repo and prints `ok`. A viewer
shows the world. `groma view` opens the terminal map (text without a
TTY). `groma web` serves the isometric web map in the browser and pins
live Backlog work on the element each task touched last. In a superproject that lists
[mounted projects](viewers/web/index.md#multi-repository-superprojects-and-linked-external-systems), it composes them on one map. `groma export
<directory>` writes a read-only static working-tree snapshot without tasks.
Use `--revision <commit>` (or `<project>=<commit>` tuples on a superproject) for one snapshot, add `--from <commit>` for comparison,
or pass `--include-filter` and `--exclude-filter` to publish a tag-selected subset.
On a TTY, `groma instructions` opens the local guide screen. A named guide or
non-interactive use prints the human guide as plain text. Agent operating rules
stay separate: `groma agent-instructions [guide]` always prints plain Markdown.

- [Project configuration](config.md)
- [Scanners](scanners/index.md)
- [Viewers](viewers/index.md)
- [Web viewer and live work](viewers/web/index.md)
- [Architecture Markdown contract](component-markdown.md)
- [Agent guides](agent-instructions/index.md)

## Change and plan

Change the architecture through groma.md. `groma add` and `groma edit` author
actors, externals, virtual components, groups, flows, meaning, OKF tags, map
colors and icons, scan curation, and collaborations. Explanations stay on the
element.

Plan what does not exist yet with a [draft](product-model.md#drafts): one
Markdown page, written with `groma draft` or
[drawn on the web map](viewers/web/index.md#drawing), that the maps show with
dashed lines. A person approves it, and `groma accept` says what was built from
it.

- [Product model](product-model.md)
- [Component Markdown contract](component-markdown.md)

## Product principles

- [groma.md manifesto](../MANIFESTO.md)

## Contribute

- [Contributing guide](../CONTRIBUTING.md)
