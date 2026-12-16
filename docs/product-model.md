# Product model

groma.md is this repository's architecture, stored as ordinary Markdown and shown
as one C4 world. Solid boxes exist. Ghosts are drafts. A generated picture of
the same repo is already out of date.

The architecture model owns identity. Source code is evidence. groma.md is the
only writer of architecture element and draft files. The project owner
controls the project title, optional concise description, and long overview in
`groma/project.md`, directly or through the web map. The
[architecture Markdown contract](component-markdown.md) defines the strict OKF
v0.2 groma.md profile.

## What you do

People and agents use groma.md. They do not edit architecture element or draft
Markdown by hand. groma.md writes those files so paths, identity, and metadata
stay consistent. The root `groma/project.md` is different: standard `title` and
optional `description` fields are frontmatter, while its normal Markdown body
is the complete project overview.

Bare `groma` opens an interactive terminal launcher with quick actions,
`Instructions` (the human guide catalog, also available via `groma instructions`),
and `Advanced commands` (a reference table of CLI commands and options).
`groma agent-instructions [guide]` is a separate, always-plain catalog of
operating rules for coding agents. Without a guide name it prints an index
naming each task-focused guide, when to read it, and the command that prints it.

`groma init` is the explicit repository-registration action for coding agents.
It reconciles one short managed groma.md block in each distinct root `AGENTS.md`
or `CLAUDE.md` that already exists. If neither exists, it creates only
`AGENTS.md`. Files that resolve to the same target through a symlink are written
once, the symlink and surrounding instructions remain unchanged, and repeated
runs keep one block. The Web setup form and terminal wizard use this same
initialization operation before opening a map.

At startup, commands check the project's installed blocks, including those
in a project selected with `--in`. The read-only `groma view --changed`
command skips this step to leave the diff intact. Other commands refresh older or
unversioned Groma blocks in place and leave current or newer blocks alone.
The instruction version changes independently of CLI releases. Removing a
block opts that file out until the next setup.

1. Open a viewer: see the world. `groma web` scans the repository and starts
   the browser map; started from an interactive terminal, it also opens the map
   in the default browser unless `--no-open` is given. On a TTY, `groma view`
   scans and starts the terminal map.
   Each live process then starts the same watch as `groma scan --watch`, so a
   later source change folds and the map updates. An architecture Markdown
   change reloads the world without scanning. `groma view --plain`, or `groma
   view` when stdout is not a TTY, prints the C4 context level as plain text
   without scanning and does not start the TUI: actors, systems, external
   systems, the relationships between them, and indexes of flows and drafts.
   `groma view <element-id> --plain` goes one level down: the element, its
   direct children, and the relationships crossing its boundary, split into
   incoming and outgoing. `groma view <flow-id> --plain` prints the flow's
   title, description, and overview, then its steps numbered in order, each
   naming the source and target element IDs and the action.
   `groma view --changed [revision]` compares a Git commit (by default `HEAD`)
   with the working tree. It groups changed files under the components that
   own them, includes changes to component records and explains unowned
   files. See [Review a change](agent-instructions/inspect.md#review-a-change).
   Every command whose plain output lists items prints one page of 50 items and
   ends with the printed range, the total, and the command for the following
   items; `--max-count <n>` and `--skip <n>` choose the window as in `git log`,
   and `--count` prints only the number of items as in `grep -c`. A complete
   list has no footer, and one `groma view` page spans its sections in order.
   `groma view <element-id|group-id|flow-id>` returns the exact complete authored
   Markdown, including metadata, every Code reference, and named sections.
   A group record includes its Members list, and a flow record includes its ordered Steps table. An exact
   repository-relative source file resolves the element whose `groma.code`
   names it and returns that owner's ID, kind, title, and parent, the file
   connections of map relationships, split into incoming and outgoing, and the
   command that prints the owner's complete record. Rows between files of one
   component are not listed. A draft ID returns its outcome, completion state,
   and member summary. Unknown targets fail with a clear message, and loading
   fails when several elements share a file. These reads do not scan or change
   architecture.
   If the architecture directory, index, or project record is missing, `groma web`
   serves browser setup for the project name and architecture folder. Submitting
   setup initializes the project, scans automatically, and opens the map at the
   same address. Interactive `groma view` offers the terminal initialization
   wizard before scanning. Bare `groma` and interactive `groma instructions`
   use that same Clack offer before opening Welcome. Plain inspection, non-interactive
   `groma`, and `groma --plain` instead fail with one sentence naming
   `groma init`, without a stack trace.
   A successful scan with no components invites TypeScript work in both viewers.
   Until an element has a description or an overview, the architecture is
   still its first scan: the browser map shows a dismissible First scan notice,
   a single `groma scan` ends with the same next step, and
   `groma agent-instructions` opens with a note that tells agents to ask the
   user whether to curate it.
   Existing drafted architecture remains available. Adding supported source
   updates the live map, including when its source directory is new.
   A startup failure reports the actual issue; it is not treated as an empty
   project. The [browser map](viewers/web/index.md) describes its setup and
   creation controls.
2. Publish a snapshot with `groma export <directory>`. The generated static
   site contains the current project profile, architecture map and flows, and
   architecture-owned source outlines. It excludes Backlog tasks and editing
   controls, and never reads the repository or a running groma.md server.
   Everything in the output directory is public data. Export reads stored
   architecture without starting a scanner, writes one snapshot, and exits.
   `--include-filter` and `--exclude-filter` export only the part
   [selected by tags](viewers/web/index.md#filtered-exports).
   Run it again to publish updated data. Hosting and access control belong to
   the chosen static host, outside groma.md.
3. `groma scan`: scan this repo. Core folds structural scan evidence into Markdown
   and counts architecture findings in the command summary, naming `groma lint`
   to read them. Findings are review
   questions about similar implementations; they are not relationship rows.
   The command prints `ok` and a short summary. It does not print the
   architecture. Scan is the one plain command without paging, because a second
   page would scan again. The scan creates systems, containers, and components
   from source evidence.
4. Change the architecture through groma.md's commands; no viewer edits element
   or draft documents.
   - A **planned part** is drafted. `groma draft <kind> <name> --parent <id>
     --overview <markdown>` writes a ghost at the path it will keep once
     accepted; the kind is system, container, or component. `--draft
     <draft-id>` files the ghost under a draft record.
   - A **part a draft touches** keeps its solid box and carries the tag:
     `groma edit <element-id> --draft <draft-id>`.
   - An **explanation** of an existing part (notes that describe it without
     changing it) stays on its document. `groma edit <element-id> --overview
     <markdown>` updates that leading body prose. `groma edit <draft-id>
     --overview <markdown>` sets the draft outcome. The optional concise OKF
     field is changed separately with `--description`. `--title` renames a
     part or a draft record while its id and file stay. `--technology` sets or
     clears an element's technology. One or several elements can take the same
     `--add-tags` and `--remove-tags` changes to their [OKF tags](component-markdown.md#tags)
     (a group and a flow take them too),
     `--color` for their [map color](component-markdown.md#colors), and `--icon`
     for their [map icon](component-markdown.md#icons) (a group takes these two as well). An empty color or icon
     clears it. The web map's [Edit form](viewers/web/index.md#reading-and-editing)
     offers tags, color and icon for one element or several. On one element it
     also offers title, description, overview and technology. Save posts one
     `groma edit` input.
   - Atomic scan evidence is curated with `groma edit`: combine empty scan
     records, including two systems into one product, move an empty scanned
     component to another container or a container to another system, detach
     files from a component, and group or ungroup sibling components. A moved
     or absorbed record takes every document stored under it to its new path.
     `--id <new-id>` renames an element: its document and the documents under it
     move to the paths of the new ID, children name the new parent, and
     concept-addressed relationship rows, flow steps and group members are
     repointed. Scans
     match elements through owned files, so a renamed ID survives them. These
     operations validate the whole change before writing.
     `--detach <file...>` removes those files from the component's Code.
     Outgoing relationship rows naming a detached file stay in the old component
     document. The next scan transfers them to the new source owner and returns
     them to the map. Scan before removing an empty component that still holds
     waiting rows. Combining components carries their outgoing rows together.
   - A [group](component-markdown.md#groups) is its own record that lists
     components of one container: `groma add group <name> <ids...>` creates it
     and prints its ID, `groma edit <group-id>` changes its title, description,
     overview, tags, color and icon, `groma edit <component-id> --group <group-id>` or
     `--ungroup` changes one membership, and `groma remove <group-id>` deletes
     the record and leaves its members in place. In the web map the
     pane of several selected components offers Group and Combine (the person
     picks the survivor).
   - An interaction is authored with `groma add relation <source>
     <target> --description <prose> --technology <text>`. Exact source
     files identify code endpoints. A virtual component uses its ID. Actor
     and external-system declarations may use concept IDs. The source element
     document holds one authored row per
     ordered endpoint pair across the architecture. `groma edit relation` rewords it; `groma draft
     relation` creates a planned row, and `groma accept relation` accepts it.
     A draft row, or a current row with a virtual component as an endpoint,
     can be removed when no flow uses it. The web map shows the claims behind a connection. Its Edit
     view rewords the displayed endpoint pair.
   - **People and outside systems** are declared, never scanned: `groma add
     actor <name> --overview <markdown>` and `groma add external <name>
     [--technology <text>] --overview <markdown>` write them stable at once.
     `groma add draft <name> --overview <markdown>` writes a draft record.
   - A **virtual component** explains a manual step or another responsibility
     that no source shows. `groma add component <name> --parent <container-id>
     --overview <prose>` creates it in an internal container. It accepts an
     optional `--description` and `--technology`.
   - **Removing** takes the id alone: `groma remove <id>` deletes an actor, an
     external, a virtual component, a ghost, or a draft record no ghost belongs to. It refuses and
     names what blocks it while other elements relate to the part, while a
     ghost still contains parts, or while ghosts still carry the draft's tag.
     A scanned component can be removed after its Code list is empty: delete its
     source files and run the owning scanner first. Flows, incoming relationships,
     and children still block removal. Scanned systems and containers stay protected.
     Removing a draft record clears its tag from the stable parts it touched.
   - The project record is the reserved id `project`: `groma edit project
     --title <text> --description <text> --overview <markdown>` merges the
     given fields into `groma/project.md`. The web map's project pencil posts
     the same input.
5. `groma accept <id>`: accept that ghost once it has evidence (scanned code
   on a component, or a scanned or stable descendant inside a container or
   system). groma.md may scan first if needed. No match: the command fails and
   the ghost stays a draft. A scan never accepts a ghost on its own. The file
   stays where it is; only its status changes.

An architect who only wants to see the repo uses 1 and 3. A builder adding
parts from elsewhere asks groma.md to draft them, then uses 1 and 5.
An expert or agent uses the same commands, including from an empty world.

## Identity

An architecture ID is a lowercase kebab-case name in Markdown that stays until
`groma edit <id> --id <new-id>` renames it. groma.md does not put architecture IDs
in application source.

Every element has one file, and every ID is unique in the tree. The file moves
with its element when a move, combine or rename changes the element's parent or
ID. `groma view <id>` resolves exactly one element.

- A drafted element receives its ID when groma.md drafts it. That is the ID it
  keeps when accepted, in the same file.
- A part a draft touches keeps its ID and its file; the tag is the only
  change.
- When a scan finds an unknown file, core derives its ID from its
  recognizable file name. It compares new files together, qualifies collisions
  with the existing container and source parent context, and uses a short
  exact-source-path hash only when readable context is exhausted. Titles omit
  the hash. Existing owners keep their IDs on later scans. The
  [Markdown contract](component-markdown.md#files-and-containment) defines the
  allocation rule; source folders do not create new architecture boundaries.
- A scanner never invents an ID for a ghost and never decides that a ghost is
  built.

## Several projects

One project is one repository and one OKF bundle. A workspace file lists several
projects so that one `groma web` serves them side by side (see
[Several projects](viewers/web/index.md#several-projects)). A workspace is
delivery only: it stores no architecture, adds no C4 element, and joins nothing
across projects.

An ID is unique inside its project. In a workspace, an address names an element
by its project's key and its ID, as in `/projects/<key>/?system=<id>`, also when
no other project uses that ID. Git history stays with each project, because a
commit belongs to one repository.

## The tree

The architecture is one tree under `groma/` (or `.groma/`): `actors/` holds the
people who use the software, `externals/` the systems outside its boundary,
`systems/` the software itself with its containers and components, `groups/`
named component groups, `flows/` scenario step records, and `drafts/` one
record per draft. It may be empty. groma.md writes it from scans,
accepted drafts, drafting, and the curation people apply through groma.md.
Scans create stable internal systems, containers and components from code.
People can also add virtual components: stable components without Code references.

After the first write of a document, later scans may refresh only nested
`groma.code` frontmatter. They do not rewrite explanations, unowned metadata,
or other authored prose.

`groma.technology`, a free-text value with comma-separated parts, is authored
through groma.md. Core reads it and both details panes show it under How it's
built. Only a system may be external: it lives under `externals/` and has no
containers.

## Scanning

`groma scan` runs once and exits. From the user's point of view it succeeds
with `ok` and a short summary of what changed. It does not print elements,
IDs, or a machine-readable architecture. If someone later needs that, it is
a different command, not scan.

`groma scan --watch` is the same scan, left running. It watches source and
project files selected by the enabled scanners in `config.json`. It does not
open a viewer. `groma view` and `groma web` run one scan before opening, then
start that watch in-process.

Each language scanner returns a validated observation of source files, symbols,
source roots, supported execution and interaction facts, and diagnostics. Core
collects the batch before writing Markdown; successful scanners contribute even
when another scanner fails. Scanners do not return C4 elements or architecture
relationships.

Core applies the batch like this:

1. An existing `groma.code` file match keeps its element and authored body. Symbols
   refresh from current evidence, but every curated file remains on that
   element, including files grouped together by a person.
2. Existing boundaries and source ownership guide placement. Source roots,
   directories and imports alone do not create containers.
3. An unknown file becomes a singleton component, unless explicit source-unit
   evidence groups companion files. A matching ghost receives Code and stays a draft.
   A scan never matches a virtual component. A new file of the same name gets
   its own owner and the virtual component keeps its ID.
4. Positive execution-entry evidence lets core create an application container
   (or reuse an empty draft container of that name) and place its unambiguous
   components. Later scans can complete unidentified
   placement while preserving IDs, source ownership, authored meaning and links.
   Existing container assignments win; shared or uncertain sources remain under
   their known system.
5. Core derives supported interactions from temporary operation and communication
   evidence through current file owners. Raw dependency graphs are not stored.
   A scan supplies no business descriptions. Singleton placement is source
   inventory, not proof of a C4 responsibility.

A scan never turns a ghost into stable architecture.

## Drafts

A draft is an outcome people are drafting toward, not a second complete
system. Its record is `groma/drafts/<draft-id>.md`: the file name is its
immutable kebab-case ID, the frontmatter names it, and the body prose is the
outcome. The elements that belong to it carry `groma.draft: <draft-id>`. A
ghost is an element document with `status: draft`, stored at the path it will
keep. A stable element may carry the tag too: the draft touches it. A draft is
complete when no element carrying its tag is still a draft; its record stays.

A draft describes outcomes and requirements. It does not specify frameworks,
file layouts, or other implementation detail unless a requirement forces it.

Parents resolve in the one tree. A drafted component may name a stable
container as `parent`.

`groma accept <id>` succeeds only when that ghost has evidence: scanned `code`
on a draft component, or at least one scanned or stable descendant under a
draft container or system (either from a scan or curation you already ran, or a
scan groma.md runs as part of accept). No match: accept fails and the ghost
stays a ghost.

On success, groma.md changes the document's `status` to `stable` in the same
file and keeps its tag. Implementation still happens in source. Accept does
not invent evidence or human verification.

## One world

Core is the only runtime that reads architecture Markdown. It loads every C4
element document under the architecture directory and every draft record under
`drafts/`, merges them into one world, and composes one shared sheet before any
viewer sees it. The sheet gives both maps their surfaces, buildings, groups,
and route paths. Each viewer only projects those fixed cells for its own
screen. It never reads the architecture files or creates another world layout.
Sibling placement follows the actual relationship endpoints inside each subtree,
so containers serving nearby components can stand together beside that region.
Packing, path costs and alignment use those endpoint positions while preserving
containment and clear connection space. The final entry/mediator/core columns
apply only when a relationship passes through an intermediate container; a
direct fan-out retains its local placement. These are shared presentation rules,
independent of scanner identity, language and project names. They add no stored
metadata or architecture boundaries.
The package
requires `groma/index.md` with the OKF v0.2 declaration and a generated
listing of immediate Markdown files and directories, and
`groma/project.md` with the explicit groma.md architecture marker.

Core also counts the lines of each element's `groma.code` files; an unreadable
file counts 0. In the web map, every source file belongs to one visible floor
group. Component file counts map project-relative from one to five floors, so
the component with the fewest files has one floor and the component with the
most has five. Each group takes the maximum member LOC and incoming/outgoing stored
interaction counts. Groups are ordered largest-first and lower footprints
expand where needed so no upper floor overhangs them. `heightUnits` range from
one to four, width reflects incoming file interactions, and depth reflects
outgoing file interactions. These counts are computed when loading the model;
raw source-dependency graphs are not persisted. Floors stay
centred on one tower axis, and facade patterns come from normalized file
extensions. The
terminal details pane keeps the aggregate count as `N files · ~M lines`.

A reserved index is not an element. Other typed OKF concepts may coexist in a
marked package, but only the four exact C4 types enter groma.md's architecture
world. A generic OKF package without the groma.md project marker is rejected.

Parents resolve by `id` across the tree. Each source file has one component
owner in the current groma.md profile. Authored code interactions link files;
core projects them through their current owners and preserves them across
rescans and regrouping. Actors and external systems remain explicit concepts.

Core selects automatically derived interactions from temporary operation and
wiring evidence. The first rule covers concretely supplied named callbacks.
Derived and authored rows are stored as ordinary linked Markdown. Current
authored text takes precedence for a matching file pair; a scan never verifies
its meaning or accepts a draft. Parents preserve each statement without
inventing runtime communication. The map bundles claims by directed owner pair
and keeps the underlying file connections available in details.

For two-way derived component interactions, the larger number of distinct
file pairs determines the visible direction. Ties retain both directions;
authored interactions retain their declared direction. Both derived
directions remain in the stored interactions, even when they share one visible route.

Runtime origin follows the standard top-level lifecycle `status` of the
document and its Code list: `draft` for `draft`, `virtual` for a `stable`
component with no `groma.code`, and `observed` for every other `stable`
element. Observed elements and virtual components draw solid (virtual
components as low flat plates on the web map); drafts draw dashed. A relationship has its own lifecycle: a row under Relationships is current,
and a row under Draft relationships is planned, independently of its endpoints.
Scans never accept planned links. Explicit acceptance moves the row into the
current table. In the Web map, neutral draft relationships have fixed dashes.
Task highlighting uses solid lines and flow highlighting uses moving dashes
with fixed destination arrowheads, regardless of origin. Clearing the highlight
restores the relationship origin style. Reduced motion keeps flow dashes static.

Git is history. Walking commits shows one file per element changing in place
as drafts are accepted.

## Work

Work comes only from the work source that `config.json` lists; a project
without one shows no tasks, even when the `backlog` CLI is installed. The
Backlog.md work-source plugin ships inside groma.md. In standalone Groma it
uses the global `backlog` CLI in each project directory. Groma already combines
the projects, so `--project .` keeps each read local and avoids counting
descendant tasks again.

The plugin reads the configured statuses and default status. The last status
is terminal. `backlog task list --json --project .` includes the project's
terminal history. When a developer opens a task, the plugin runs
`backlog task view <id> --json --project .` in the owning project.
Web and terminal share live updates from
`backlog task list --json --project . --watch`. Each complete JSON response
replaces the project's list and the plugin notifies its host. Closing the
subscription stops the CLI process. Groma never reads or watches Backlog
storage directly.

A task touches
every element whose `groma.code` maps one of its modified files, newest file first,
then every element referenced by exact `id` or exact repository-relative source
file. Each element appears once. References describe planned scope before edits;
modified files record actual changes and supply task diffs. Unmatched references,
including external URLs, remain task context.

The terminal map marks tasks in its currently shown
statuses on those elements; default and intermediate statuses start shown. The web map stands one pin per assignee and task
on the element the task touched last; an unassigned mapped task gets one generic
Backlog pin. The Live work island filters pins and chips by the configured
statuses, showing a filter only while that status has a mapped pin. A filter
appears when the first matching pin arrives. The configured terminal status starts
hidden. The configured default status represents future work, starts shown, and uses
draft treatment on the map; every other configured status starts shown. The
island's Backlog mark is the tasks switch: one click takes every pin and task
highlight off the web map, and the next brings them back with the status filters
as they were. The switch never changes the filters, so a work update that
arrives while tasks are off leaves them off. Without the CLI, the plugin supplies empty work and every architecture flow
remains available.
