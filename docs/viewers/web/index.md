# Web viewer

The web plugin shows groma.md's world in a browser. `groma web` starts it and
prints its address. Started from an interactive terminal, it also opens that
address in the default browser while the startup continues; `--no-open` keeps the
browser closed. Agents and scripts that run commands without a terminal, and
Backlog.md, get only the printed address. Automation that runs `groma web` inside
a terminal, such as a tmux pane, should pass `--no-open`.

If the architecture directory, index, or project record is missing, the local server
shows browser setup for the project name and architecture folder. An existing
folder keeps its location. **Continue** uses the shared initialization operation,
then shows **Set up plugins** with one section per kind:

- While `config.json` lists no work source, **Tasks** comes first with Backlog.md:
  checked and locked when its CLI is installed, or offered with **Install**
  (preselected) when it is missing. When you open the map from Backlog, the
  running server supplies tasks and its version directly. Setup records that
  version in `config.json` without installing or initializing Backlog again.
- **Scanners** has one selection row per scanner with detected versions and
  installation state. Detection paths stay in collapsed, searchable details;
  declarations without a version do not create a warning. Scanner problems appear
  before ordinary choices.

**Install & scan** installs the selected additions; with nothing to install, the
action is **Scan project**. Both open the map at the same address after preparation.

Opening an initialized project first checks the plugins `config.json` lists.
When a configured plugin is missing on this computer, the startup card shows
**Restore plugins** with one row per missing plugin and two choices:

- **Restore** installs the missing plugins one at a time and opens the map when
  all are present.
- **Proceed without them** opens the map read-only: no scan or source watch runs,
  the header says **Read-only: plugins missing**, and the map offers no write
  controls or plugin settings, as for a historical view.

[`startup/restore.ts`](../../../src/viewers/web/startup/restore.ts) presents the
rows; [`plugins/management.ts`](../../../src/plugins/management.ts) decides what is
missing and restores it. See [Project configuration](../../config.md).

While scanning, each active scanner has its own row and activity indicator so
parallel work stays visible. An initialized project runs one scan, then builds its
first map once from the reconciled architecture before opening. The live process
starts the same watch as `groma scan --watch` before scanning, so source edits
during startup are retained. [`project-site.ts`](../../../src/viewers/web/project-site.ts)
owns temporary startup state and streams updates through `startup-events`;
[`startup/page.ts`](../../../src/viewers/web/startup/page.ts) and
[`startup/progress.ts`](../../../src/viewers/web/startup/progress.ts) present the
forms and live progress.

The server listens on this computer only. A project can set another host with
[`webHost` in `config.json`](../../config.md#web-host), and `--host` sets one for a
single launch. When other computers can reach that host, `groma web` warns at
every start that the map is served without sign-in.

If startup reports an occupied port, an interactive terminal asks whether to try
the next available port above the requested port (`4748`, `4749`, and onward for
the default `4747`). Without an interactive terminal, it exits with an instruction
to run `groma web --port 0` for an available port.

The shared viewer rules live in [Viewers](../index.md).

## Multi-repository superprojects and linked external systems

A superproject lists relative repository paths under `projects` in `<groma-root>/config.json`:

```json
{
  "projects": ["./shop-fe", "./shop-be"]
}
```

Superprojects compose recursively across nested levels:

- Opening `groma web` in a superproject serves one combined C4 map across all mounted repositories at `/` without starting language compiler sessions on startup.
- A combined map, at the root or at a nested superproject, runs no scanners, so it shows no scanning warning and no **Plugins** entry. Each project's scanner state and plugins are managed on its own map at `/projects/<key>/`. Set up the superproject root's own scanners with `groma scanner setup` in its folder.
- The header project switcher navigates between `All projects` (`/`) and any mounted subproject or leaf repository (`/projects/<key>/`), where single-repository scanning and per-repository Git history live. A map embedded in Backlog (`?embed=backlog`) has no switcher: Backlog's project sidebar chooses the project it shows. When the superproject root is a Git repository and every mounted `projects` entry is tracked inside its Git tree (as subdirectories or submodule gitlinks), Time Machine is also enabled at `/` and expands submodule gitlinks automatically; for loose sibling checkouts, `/` stays live-only.
- An external system (`externals/<id>.md`) can declare `groma.project: "../shop-be"` (or `../shop-be#orders`). When opened standalone, its details pane offers switching into that project at `/linked/<id>/`. When both repositories are mounted in the same superproject, Groma hides that external placeholder and its coarse external-system edges so they never route to the internal `C4 System` or `C4 Container` element. That is hiding only: the mounted internal system stays visible on the combined map, without the placeholder's edges. A reference with a system ID (`groma.project: "../orders#payment-gateway"`) shares instead: it names an external system that another mounted project declares. When that system has no `groma.project` of its own, the combined map shows it in place of the referencing placeholder, with the referenced document's own text, tags and icon. The referencing document's text, tags and icon are not merged in. Relationships and flow steps from both projects attach to the one shown system. Each project's own map keeps its placeholder.
- Cross-repository relationships and multi-repository flows live in the superproject's own `<groma-root>/relationships.md` (linking exact source files, virtual components, actors, or external systems, whether or not a mounted project declares them) and `<groma-root>/flows/<id>.md` (linking component documents across mounted repositories). A combined map also shows those of every superproject mounted below it, at any depth; a nested superproject's flow carries its project key, such as `commerce::checkout`. It leaves out a mounted project's flow that steps onto an external system it hides, which that project's own map still shows. Edits made on the combined map are saved where the row or flow is stored. A relationship's pane names the document that stores the row it shows, either the superproject's `relationships.md` or a project's documents, and an edit or removal writes only that document. A flow is saved in the superproject that stores it. An edit that would break a nested superproject's flow is refused with the flow named, checked on that superproject's own map. A row saved in a nested superproject links only the projects that superproject mounts, so its own map still shows the row.

[`project-discovery.ts`](../../../src/project-discovery.ts) resolves recursive project trees and stops upward directory discovery at uninitialized `.git` boundaries. [`supergraph.ts`](../../../src/supergraph.ts), [`supergraph-links.ts`](../../../src/supergraph-links.ts), and [`supergraph-flows.ts`](../../../src/supergraph-flows.ts) compose the supergraph and the relationships and flows of its superprojects, [`supergraph-authoring.ts`](../../../src/supergraph-authoring.ts) finds the superproject an edit on it changes, and [`workspace/server.ts`](../../../src/viewers/web/workspace/server.ts) routes `/`, `/projects/<key>/`, and `/linked/<id>/`.

## Static publication

`groma export <directory>` reads stored architecture and writes the web view as
static HTML, JavaScript, snapshot, and generation files. The read-only page
includes the project profile, architecture, flows, and source inspection. Every
export excludes tasks, task pins, task search results, and editing controls. It
does not contact Git, Backlog, or a groma.md server.

The export is a public disclosure boundary: every project description, diff, and
source file copied into the output can be read by anyone who can access the static
host. Publish the directory only through a static host whose access rules match
the project.

Export does not run a scanner; run `groma scan` first when source changes need to
be reflected in the stored architecture. By default, export captures the working
tree, including uncommitted source changes.

Use an explicit commit to capture its architecture, source, and commit metadata
regardless of the current checkout:

```sh
groma export ./site --revision HEAD
```

Use two explicit commits to export a comparison:

```sh
groma export ./site --from "$BASE_SHA" --revision "$HEAD_SHA"
```

The site opens the comparison from the older commit to the newer one, whichever
order `--from` and `--revision` name. Closing the comparison opens the newer
commit, and the revision picker offers the two exported commits.

On a superproject whose mounted repositories are Git submodules, a single bare
commit on `--revision` and `--from` expands every submodule gitlink automatically.
For superprojects mounting independent repositories (or previewing changes in a
subset of repositories), pass repeatable or comma-separated `<project>=<commit>`
tuples (with optional `root=<commit>` when the superproject hub itself is in Git;
omitted Git-backed projects default to `HEAD`, and comparison runs from `--from`
to `--revision` in the order given):

```sh
groma export ./site \
  --from shop-fe=v1.2.0,shop-be=v2.4.0 \
  --revision shop-fe=v1.3.0,shop-be=v2.5.0
```

`web/export.ts` and `history/supergraph-history.ts` package the shared history
comparison, map layout, source contents, and outlines; `web/data.ts` selects
those bundled views through the same read boundary used by the live viewer.

### Filtered exports

`--include-filter` and `--exclude-filter` take comma-separated
[OKF tags](../../component-markdown.md#tags) and export the part of the
architecture meant for one audience:

```sh
groma export ./site --include-filter payments --exclude-filter internal
```

- `--include-filter` keeps what the tags select, with the parents that hold it.
  Without it the export starts from the whole architecture.
- `--exclude-filter` removes what its tags select, and wins when both filters
  name the same element.
- A relationship is exported when both of its ends are. A flow is exported
  when all of its steps are and it carries no excluded tag. A group is exported
  when one of its members is, so a group with an excluded tag goes with its members.

An excluded element is absent, not dimmed: the map is laid out for the subset,
and the element's descriptions and source files are not written to the output.
A filter that leaves no element fails instead of writing an empty site. So does
a filter that names a tag nothing carries: the tag is most likely mistyped, and
a mistyped exclude would publish what it was meant to leave out.
The [worked example](../../component-markdown.md#exporting-a-subset) shows the
rule, which is `subsetByTags` in
[`src/tag-selection.ts`](../../../src/tag-selection.ts). Exporting never changes
the stored architecture.

### Social previews

Export also writes one `cover-<theme id>.png` per enabled theme, such as
`cover-light.png`, at 1200x630 pixels. Each cover uses the actual map, the graph-paper grid, and a
footer with the project title and groma.md attribution.

Set the public directory URL when publishing so the initial HTML contains
absolute Open Graph page and image URLs:

```sh
groma export ./site/architecture/blueprint --url https://example.com/architecture/blueprint/
```

Without `--url`, the export remains portable with a relative light-cover link and
no canonical Open Graph URL. `groma web` emits metadata using the request URL and
serves the same PNGs, generated on the first image request and refreshed after
architecture changes, using bundled `resvg` WebAssembly and DejaVu fonts.
The `web/sharing` domain (`cover.ts`, `images.ts`, `metadata.ts`) owns cover and
Open Graph generation for both export and live delivery.

## Layout and panels

Below 900 CSS pixels, the standalone and embedded maps start with the hierarchy
collapsed. Opening an item replaces the hierarchy with its details. Close the
panel to return to the map. A direct link still opens the selected item. Fit
uses the map width behind the panel, so opening a reader leaves the camera
room to show the selection. At 900 pixels and wider the two panels can stay
open side by side.

A map whose address names no selection opens on the whole map with nothing
selected. At 900 pixels and wider, a map of the current working tree with
exactly one internal system opens on that system instead, with its details open.

### Empty states and first-scan curation

- An empty world shows a welcome card with the project name. On a map with
  **Settings -> Plugins**, it also offers **Set up scanners**, which opens that dialog.
  **Draw** begins a first [drawing](#drawing).
- A world with existing architecture but no components shows a dismissible notice
  pointing to `groma scanner setup`.
- When components exist but no element has a description or overview, the
  dismissible **First scan** notice offers **Copy prompt**, which copies an agent
  prompt pointing to `groma agent-instructions`. It disappears once any element
  has a description or overview.

### Reading and editing

One rule decides where a write lives in the web map:

- **Reading never writes.** Whatever a person clicks or types while reading the
  map or a pane only selects, navigates, or changes the view: selection, the
  open draft, lit flows, tag focus, filters, theme, and camera. That state lives
  in the URL or the browser, never in the architecture.
- **A pane writes only from a view the person opens.** On a live current map a
  reading pane holds write entries in its header: buttons that open such a view
  and store nothing themselves. It holds no other control that writes and no
  input.
- **Every write is approved the same way.** A write view holds one write. It
  shows what the write needs, its fields or, for a write that needs none, one
  line that says what it will do. It ends with the approval bar at the bottom
  of the pane: **Cancel**, then the button that approves the write. Only that
  button writes, once, and returns the pane to reading; Enter in a field
  presses it. Cancel and Escape return to reading and leave the stored data
  alone. While the write is in flight the view waits, and a failed write leaves
  the view as it was with its message in the bar. No write has a layout or an
  approval step of its own. The dialogs that write (Add, the project editor)
  end with the same approval bar. [Drawing](#drawing) is a write view as well:
  the map is its form, and the drawing bar holds its Cancel and Save.
- **Unsaved input keeps the selection.** While a write view holds input that
  is not stored, nothing else can be selected: a click on the map, in the
  hierarchy, on a task, a flow or a search result, and the pane's close button
  change nothing, and the view asks for the changes to be saved or cancelled
  first. Cancel and Escape in the view drop them. The view answers this
  through `mayLeaveWriteView` in
  [`organisms/write-view.ts`](../../../src/viewers/web/organisms/write-view.ts).
  Whoever would show something else in the pane asks it first: every function
  of `render.ts` that changes the selection for a person's gesture, and the
  code reader before it opens a file.
- **The approving button says Save.** It says something else only where
  another word tells better what happens: **Add**, **Approve**, **Remove**,
  **Combine**, and **Create group**.
- **A record has one write entry, Edit.** It opens the Edit view of the
  selected element, relationship, group, or flow: every field a person can set
  on the record in the web map, and nowhere else can they change. Picking and
  typing store nothing.
  **Save** sends the changed fields as one `groma edit`.
- **A record's other writes are entries of its Edit view.** **Remove** and, for
  a container, **Add component** stand above the fields. Each opens its own write view in place of
  the Edit view. They act on the stored record: while the fields hold unsaved
  changes they do not open and ask for the changes to be saved or cancelled
  first.
- **Several selected elements share one Edit view.** It offers Tags, Color and
  Icon. A selection made entirely of components also offers **Group** and **Combine**.
- **The pane of a draft has one write entry, Approve,** while it waits for
  approval. The button approves exactly the plan that the pane showed. If the
  draft's page changed since then, nothing is approved and the bar asks the
  person to read it again. The page itself is written with `groma draft` or by
  [drawing](#drawing).

| Write | Entry | The view shows | Approving button |
|---|---|---|---|
| Edit an element or relationship | Edit, in its pane | the fields | Save |
| Add a virtual component | Add component, in the container's Edit view | Name, Description and Overview | Add |
| Edit a group | Edit, in its pane | Title, Description, Overview, Tags, Color and Icon | Save |
| Edit a flow | Edit, in its pane | Title, Description, Overview and Tags | Save |
| Edit several elements | Edit, in the selection pane | Tags, Color and Icon | Save |
| Remove an element, group, or relationship with a virtual component | Remove, in its Edit view | one question | Remove |
| Group components | Group, in the pane of several components | a field for the group name | Create group |
| Combine components | Combine, in the pane of several components | a list to pick the component that stays | Combine |
| Approve a draft | Approve, in its pane | one line that counts what will be built | Approve |
| Draw a draft | Draw, beside Drafts | the map with the drawing bar | Save |

Every write of a pane is one function in
[`organisms/commands.ts`](../../../src/viewers/web/organisms/commands.ts) that
only describes it: the label of its entry, what its approving button says, its
fields or question, and the writer it calls.
[`organisms/write-view.ts`](../../../src/viewers/web/organisms/write-view.ts)
paints every one of them, so a new write cannot bring its own controls: it is
one more function in `commands.ts`, added to the entries of the pane or of the
Edit view that offers it. **Add component** resolves to the new component's
ID, and the pane then selects that component; the camera stays where it is. Every form that writes, in a pane or a dialog, is a
write form: one atom,
[`atoms/write-form.ts`](../../../src/viewers/web/atoms/write-form.ts), gives
its fields one look (the class `write-form`: a small label over its control)
and builds its approval bar, which holds Cancel and the approving button, runs
one write at a time, and shows a failed write's message. A form that writes
styles no field and builds no approval button of its own. Only the drawing bar
draws the field and the two buttons its own way, as round as every bar that
floats on the map. A new editable field
is one entry in its Edit view's field list. For an element this is `elementFields` in
[`organisms/details.ts`](../../../src/viewers/web/organisms/details.ts). Groups and flows share
`wordingAndTagFields` in [`organisms/commands.ts`](../../../src/viewers/web/organisms/commands.ts).
Groups and elements share `colorAndIconFields` for Color and Icon. Put a
field that several elements can share in `sharedElementFields`; the core's
`fieldsOfSeveralElements` in [`src/edit.ts`](../../../src/edit.ts) decides which fields
several elements take. The
code that paints what a person reads receives no write hook: `paintDetails`
takes what the pane reads and the write hooks
([`PaneWrites`](../../../src/viewers/web/organisms/writes.ts)) as two arguments,
and hands the hooks only to the function that paints the Edit entry.

The plugin source form of Settings (**Add plugin** and **Choose version**) is a
write form as well: the same label, field and approval bar. The Plugins screen
runs its write the way it runs every plugin action, so the form closes when its
button is pressed and a failed action shows above the plugin list.

- **Element fields:** `title`, `description`, `overview`, `technology`, `parent`
  (where the component can move), tags, `color`, and `icon`. Empty optional
  values clear the field. The Tags field is one box that holds the tags as
  chips and the text being typed: Enter or a comma turns the typed text into
  a chip, Backspace in the empty text takes the last chip off, and the × on a
  chip takes that one off. The tags already in use are offered under the box,
  narrowed by what is typed. Save sends the tags added and the tags removed
  (`addTags`, `removeTags`), not the list. The Color field offers no color and
  each named color; the Icon field offers **No icon** or **Icon**, and under
  **Icon** each named icon under the name of its kind. The title of either
  field names the pick.
- **Relationship fields:** `description` and `technology`.
- **Flow steps** are edited with `groma edit <flow-id> --steps`.
- **Drafted parts:** A part that only a [draft](../../product-model.md#drafts)
  plans has no record yet, so its pane offers no Edit. Its **Draft** row opens
  the draft that plans it, and [drawing](#drawing) changes it.
- **Removal:** **Remove** is offered
  only where `groma remove` would succeed: an unreferenced actor, external
  system or virtual component, a group, and a
  relationship with a virtual component that no flow uses. An element or a group
  that a draft builds on or connects to stays while the draft names it. It asks in its own view and
  writes when its approving button is pressed. Removing a group leaves its members in place.
- **Conflict checking:** A single record's form submits changed values with
  their original values. Tag additions and removals merge with the current tags.
  If another edit changed one of the conflict-checked fields concurrently,
  **Save** preserves the unsaved input and shows the original,
  current, and proposed values without writing.
- **Several selected elements:** Shift-clicking elements selects them together,
  and the pane lists them in place of one element's details, each component
  with the group it is in
  ([`organisms/selection-details.ts`](../../../src/viewers/web/organisms/selection-details.ts)).
  The map gives every selected component the focus look and softly accents the
  components one hop from any of them. A click on a listed element selects it
  alone. A shift-click drops it from the selection. On a live current map,
  **Edit** offers Tags, Color and Icon. A partial tag chip shows how many
  elements carry it. Press its name to add it to all, or × to remove it from
  all. A shared color or icon starts selected. A mixed field starts with no
  choice. Picks preview on every selected element. **Save** applies the changes
  to all in one edit, without checking opening values. When every selected
  element is a component the pane also offers **Group** (name them as one group, `groma add
  group`) and **Combine** (fold them into the one the person picks, `groma edit
  --combine`). Changing the selection returns the pane to reading; an open
  view that holds unsaved input keeps the selection instead.

Historical and exported maps are read-only and expose no write controls.

### Drawing

**Draw** turns the map into one write view, and the map itself is the form. A
person takes a part from the drawing bar, puts it on a surface, names it in
place and connects it, and the map shows every step at once. **Save** stores the
whole drawing as one [draft](../../product-model.md#drafts). Until then nothing
is stored: **Cancel** drops the drawing, and the browser asks before the page
closes on it.

- **Entries:** **Draw** stands beside **Drafts** and on the card of an empty
  project. It goes on with the draft whose pane is open, and otherwise begins a
  new one. **New draft**, at the end of the list of drafts, always begins a new
  one. Only the live current map of a single project can be drawn on: a drawing
  becomes a page of one project, and a combined map shows several.
- **The bar** holds the tools, undo and redo, the name of the draft, and the
  approval. It opens while the pointer or the keyboard is on a tool, and then
  every icon has its name below it. On a touch screen the names always show.

  | Tool | Key |
  |---|---|
  | Select and move | `V` |
  | Person, External system, System, Container, Component | `1` to `5` |
  | Connect | `C` |
  | Undo, Redo | `Cmd/Ctrl+Z`, `Cmd/Ctrl+Shift+Z` |

- **Putting a part down:** The part hangs at the pointer as it would stand
  there, and the surface that would take it is lit. A click puts it down.
  Components stand in containers and containers in systems, so over ground that
  has none the missing surfaces come along. A component that is put down on a
  group joins it. People and external systems always go to the island they share.
- **Connecting:** With **Connect** chosen, a drag from one component, person or
  external system to another one connects them. If they are connected already,
  that connection is selected.
- **Changing:** A drag moves a part of this draft with everything on it. The pane
  shows the facts of the selected part, connection or draft as fields. Such a
  field stores nothing: it is a step of the drawing, which undo takes back. A new
  name in **Group** puts a new group around a component, which stays in place.
  **Delete** takes a part away with everything on it, its connections and the
  flows through it. Everything that this draft does not plan is only read, also
  the parts of other drafts.
- **Places:** A part stays where it was put, and the map
  [makes room for it](../../product-model.md#one-world). Save
  stores the [place](../../component-markdown.md#drafts) of every part.
- **Approval:** A changed plan has to be approved again. Moving a part changes no
  plan.
- **Changes meanwhile:** If somebody else changed the plan on the draft's page
  since the drawing began, Save stores nothing, says so in the bar, and leaves
  the drawing open. A part that was built meanwhile stays built.
- **Escape** closes the name field, then lets go of a tool or a drag, then of the
  selection. It never ends a drawing.
- **What waits:** The revision picker, the list of drafts, **Tags**, **Add** and
  **Layers** are dimmed until the drawing ends. Task pins, the tasks bar and the
  C4 filter are hidden, and no tag focus dims the map. What a scan or an agent
  stores meanwhile appears after the drawing.

A drawing is a list of drafts, one after each step. A step is a function of
[`src/drafts/edit.ts`](../../../src/drafts/edit.ts): it takes a draft, answers
with the next one, and knows nothing of the map.
[`drawing/session.ts`](../../../src/viewers/web/drawing/session.ts) keeps the
list and lays the map for each draft, so undo is a step back in the list.
[`drawing/control.ts`](../../../src/viewers/web/drawing/control.ts) begins and
ends a drawing and connects its parts:

| To change | Look in |
|---|---|
| the tools, their names and keys | [`drawing/tools.ts`](../../../src/viewers/web/drawing/tools.ts), and [`drawing/keys.ts`](../../../src/viewers/web/drawing/keys.ts) for keys without a tool |
| the bar and how it opens | [`drawing/bar.ts`](../../../src/viewers/web/drawing/bar.ts), [`drawing/bar-names.ts`](../../../src/viewers/web/drawing/bar-names.ts) |
| what the pointer does | [`drawing/gestures.ts`](../../../src/viewers/web/drawing/gestures.ts) |
| which surface takes a part, and which ones come along | [`drawing/ground.ts`](../../../src/viewers/web/drawing/ground.ts) |
| what hangs at the pointer, and the place it gets | [`drawing/hand.ts`](../../../src/viewers/web/drawing/hand.ts) |
| how the rest of the map makes room | [`src/sheet/drafts/`](../../../src/sheet/drafts) |
| the field on the map that asks for a name | [`drawing/name-tag.ts`](../../../src/viewers/web/drawing/name-tag.ts) |
| the fields in the pane | [`drawing/pane.ts`](../../../src/viewers/web/drawing/pane.ts), and [`drawing/grouping.ts`](../../../src/viewers/web/drawing/grouping.ts) for **Group** |
| what waits while a person draws | `WAITING` in [`drawing/control.ts`](../../../src/viewers/web/drawing/control.ts) |
| what Save writes | `storeDrawing` in [`src/drafts/store.ts`](../../../src/drafts/store.ts) |

### Header, search, and controls

The top header groups the groma.md lockup (on a project
[opened from another project's map](#multi-repository-superprojects-and-linked-external-systems),
the lockup and the other project's name link back to it), the project title from `project.md`,
the counts of the systems, containers, and components that exist, the revision
picker, **Search**, and the view controls (**Fit**, `-`, zoom readout, `+`,
**Settings**, **Help**, and **Info**):

- **Iso**, **2D**, and **Layers** sit in the projection bar at the top left of
  the map, above the C4 filter. `F2` toggles **Layers**, `F1` hides the controls
  for a map-only view, and `F3` toggles the performance/debug panel.
- **C4 filter bar:** The floating icon bar beside the hierarchy toggles **Actors**,
  **Systems**, **Containers**, **Components**, and **Relationships** on the map.
  Choices persist in `localStorage` and URL parameters.
- **Drafts** appears beside the view switch when the project has a
  [draft](../../product-model.md#drafts). Its list names every draft with its
  state: waiting for approval, approved with how many of its components are
  discovered, or that its page does not fit the architecture. A click opens the draft
  ([`draft/list.ts`](../../../src/viewers/web/draft/list.ts)). On a map that can
  be drawn on, **Draw** stands beside it and begins a [drawing](#drawing).
- **Tags** appears beside the view switch when an element, group, or flow carries
  a tag. Open it with a click or `T`. The list shows tags alphabetically and
  counts the records that carry each tag directly. Type to find a tag. Point at a row or use ↑ and ↓
  to preview a toggle. Click or press Enter to apply it.
  Escape or a click outside closes the list. Details chips toggle the same focus.
  - With two or more focused tags, **any** matches elements and flows with at
    least one, and **all** requires every tag on the same element or flow.
    A component in a `payments` container that carries `internal` itself matches
    `payments` and `internal`. A `payments` component that is a step end of a
    flow tagged `checkout` matches `payments` and `checkout`.
  - Choose **not** to exclude a tag. A filled chip includes a tag and an
    outlined chip excludes it. Click × to remove a filter.
  - Tags dim unrelated elements, groups, connections and task pins in place.
    Group tags highlight the members. Flow tags highlight the ends of each step.
    The full map stays visible. Previewing, applying and clearing tags leave
    the hierarchy, selection, zoom and position unchanged. **Fit** works as usual.
    [Tag matching and example](../../component-markdown.md#focusing-on-tags).

  [`tags/tag-focus.ts`](../../../src/viewers/web/tags/tag-focus.ts) owns the focus and the bar, and
  [`tags/tag-list.ts`](../../../src/viewers/web/tags/tag-list.ts) owns the list.
  [`flow/list.ts`](../../../src/viewers/web/flow/list.ts) keeps the open branches across repaints.
- **Colors:** The Edit form of an element or group has a **Color** field: no color, then
  each [named color](../../component-markdown.md#colors) in the current theme's
  values. The map mixes the saved color into the element's surfaces and outline;
  selection, lit flows, task marks and drafts keep their own look over it, and a
  comparison switches authored colors off because color means change there.
  A group's color lightly tints the ground under its zone's hatch and colors its outline.
  While the form is open the map shows the picked color on the element or zone; it is
  stored only by **Save**, and stays on the map from the pick until the saved
  map arrives
  ([`editing/appearance-preview.ts`](../../../src/viewers/web/editing/appearance-preview.ts)).
- **Icons:** The Edit form of an element or group has an **Icon** field with
  two parts, **No icon** and **Icon**. The field shows nothing else until
  **Icon** is on; for several elements whose icons differ, neither part is on
  when the form opens. **Icon** lists each
  [named icon](../../component-markdown.md#icons) under the name of its kind,
  below a box that filters them: an icon stays while its name or the name of
  its kind contains the typed text. A picked icon stays picked while the
  filter hides it, and the field's title names it. The name makes room for
  the saved icon, so the map lays itself out again. While the form is open
  the map shows the picked icon in the room the name has now.
  - An icon is part of its name, like the icon of any label. It lies on the
    name's line, one gap before the text: on the roof of an external system or
    component, and before the title of a system, container or group. An
    actor's round roof centres its name, so there the icon lies above the
    name, centred over it.
  - Its size comes from the name's letters: its box is 0.9 times the font
    size. So it follows its name: a title's icon changes with the title's size
    step when the map is zoomed, and a small roof name has a small icon. No
    icon is drawn larger than that. An icon is drawn whenever its name is:
    like the name it only gets small when the map is zoomed out.
  - An icon has one drawing, its object, built like the map itself: flat
    shapes with a height that lie on a footprint, like a small relief. Nothing
    in it stands upright as a thin sheet: a window, a document or a sign lies
    face up, and is thick enough to show a wall. Each view looks at that
    object the way it looks at the map. The 2D view sees it from straight
    above. The Iso and Layers views see the same object from the map's angle,
    so the heights of its parts show as walls and it turns with the map. The
    hierarchy rows, the details title and the Icon field show the drawing of
    the 2D view.
  - The object lies with the middle of its ground on the middle of the icon's
    box, in every view. Before a title a high object rises a little over the
    edge of its surface, within the empty ground every surface keeps along its
    edge, so it never covers a building.
  - An object is a fine line drawing: quiet lines of one width over faces a
    little off paper, shaded like a building's. It has one accent, the thing
    that says what the object is: a database's top disc, a terminal's prompt.
    The accent is drawn in ink. When the element or group has an authored color
    the accent takes it, and the rest of the object stays neutral. A selected
    or lit element draws all of its icon's lines in the highlight. An icon is
    the same drawing at every size: only the width of its lines follows the
    zoom.
  - The objects are in one file per kind under
    [`icons/objects/`](../../../src/viewers/web/icons/objects), in the kinds
    [`src/icons.ts`](../../../src/icons.ts) names, and
    [`icons/objects.ts`](../../../src/viewers/web/icons/objects.ts) joins them.
    [`icons/parts.ts`](../../../src/viewers/web/icons/parts.ts) holds the
    parts they are built from: a prism is a flat outline on the footprint
    raised straight up, which gives sheets, plates, boxes and cylinders. The
    size of an icon's box and its place on a roof are in
    [`sheet/measure.ts`](../../../src/sheet/measure.ts);
    [`iso/painting/text.ts`](../../../src/viewers/web/iso/painting/text.ts)
    places it on a title's line.
    [`iso/painting/icon-faces.ts`](../../../src/viewers/web/iso/painting/icon-faces.ts)
    decides which faces of an object the reader sees,
    [`iso/painting/icons.ts`](../../../src/viewers/web/iso/painting/icons.ts)
    draws the object from any view, and
    [`iso/painting/icon-camera.ts`](../../../src/viewers/web/iso/painting/icon-camera.ts)
    holds the rule by which an icon's lines follow the camera. Adding an icon
    means adding its name to its kind in [`src/icons.ts`](../../../src/icons.ts),
    its object with one accent to that kind's file, and its name to the
    [contract's table](../../component-markdown.md#icons). Draw the object as
    its picture from above, give its parts a height, put the accent on a top,
    and look at it from both views.
- **Search (`/` or `Cmd/Ctrl+K`):** Ranks architecture elements and stored groups
  together with task IDs and titles from the configured work source. A group is
  found by its title or id and is listed with the path of its members' container.
  `Up`/`Down` preview matches; `Enter` opens the selected element, group or task;
  `Escape` restores the prior selection and camera. When Backlog embeds the map
  with `search=backlog`, `Cmd/Ctrl+K` opens Backlog's search instead and only
  `/` and a click on the field open this one; see
  [Backlog's search](#backlogs-search).
- **Themes:** **Settings -> Theme** offers **Auto** and the
  [themes `config.json` enables](../../config.md#themes): the bundled **Light**,
  **Dark** and **Blueprint** unless the project lists its own. **Auto** follows
  the system appearance. Host integrations can also load ephemeral `*.theme.json`
  files for one `groma web` session via repeatable `--theme-file <path>` flags
  without changing `config.json`. With `?embed=backlog`, the map uses the
  enabled theme in `theme=<id>` as soon as it starts loading. Backlog sends
  later changes through `{ gromaTheme }` messages. Groma hides its theme
  picker and leaves `localStorage` unchanged.

### Time machine and revision comparison

The revision picker in the header starts at **Current working tree** and searches
current-branch commits by hash, subject, or body. Selecting a commit loads the
architecture and source measurements from that Git snapshot in read-only mode.

Choosing **or compare 2 revisions** opens a side-by-side `A vs. B` revision box
(`web/revision/view.ts` and `web/revision/control.ts`), always ordered from the
older revision (`A`) to the newer one (`B`):

- Components are matched by their stable IDs and marked **Added**, **Modified**,
  or **Removed** based on their own architecture or owned-source changes;
  relationships carry independent change statuses. Unchanged elements recede on
  the map so changes stand out.
- The hierarchy opens on **Changes** (`web/comparison/tree.ts`), listing changed
  components under their systems and containers followed by changed relationships,
  while the bottom changes bar (`web/comparison/control.ts`) filters by status and
  steps through changes with `J`/`K`.
- Comparison details (`web/comparison/details.ts`) highlight prose changes in
  **What it does** and open unified file diffs (`web/source/diff-view.ts`) in
  **How it's built**.

### Hierarchy, details, and flows

The collapsible left hierarchy pane contains **Actors** (with each actor's
authored flows nested beneath it) and **Structure** (internal systems, containers,
and components, followed by **External systems**). Clicking a flow row checks it,
highlights its ordered route path with animated directional dashes on the map, and
opens the flow reader in the right details pane. Multiple flows can stay checked
at once. When a flow carries tags, its reader shows a **Tags** row after the
description and overview
([`flow/reader.ts`](../../../src/viewers/web/flow/reader.ts)). Press a tag to toggle the map's focus.

Click anywhere on a group's zone to select the group alone; a building in the zone still
selects its component. The group's pane shows the description, overview, tags, and links to
its members. Click a member to select that component. The pane of a component in a group
names the group, and that name selects the group.
Opening a group link frames its members. A group without members draws no zone; its link or its search result opens it
([`organisms/group-details.ts`](../../../src/viewers/web/organisms/group-details.ts)).

An open draft stays clear on the map while everything else steps back, like
under a tag focus: its parts, the parts it connects to, and the surfaces they
stand on. A tag focus that a person sets wins over the open draft. The camera
frames what stays clear
([`draft/focus.ts`](../../../src/viewers/web/draft/focus.ts)).
The draft's pane ([`draft/pane.ts`](../../../src/viewers/web/draft/pane.ts)) shows
its outcome, its state, and what its page plans:

- **Parts** is one tree by place
  ([`draft/parts-tree.ts`](../../../src/viewers/web/draft/parts-tree.ts)). The
  small picture of a part has the lines that the part has on the map, and below
  its name stands its text from the page. In a draft with more than 20 rows the
  containers start closed, and a closed one says how many parts it holds. Once the
  draft is approved, a surface says how many of its components are discovered. A
  click selects the part.
- **Connections** and **Flows** of the draft. A connection is selected with a
  click, and a flow is lit with its checkbox. A flow over a connection that went
  away since cannot be lit, so it is listed with that connection.

The pane of a part has a **Draft** row for each draft that plans it, changes it,
or takes it away, with what changes or why it goes away. The panes of a planned
connection and a planned flow have the same row. It opens the draft.

A name that stands for an element in a list shows the element's ID while the
pointer rests on it, as a link to an element does in the stored records: a
hierarchy row, an actor of the flow list, a child, a group member, a selected
element, an end of a relationship or of a flow step, a search result, and an
element a task names. A group's name shows the group's ID the same way: in the
Group row of a component's pane, beside a component in the selection of
several, and in a group's search result
([`showIdOnHover`](../../../src/viewers/web/atoms/text.ts)).

The right details pane opens when an element, relationship, group, flow, draft, or task is
selected (and can be expanded for wider source and diff reading):

- **What it does:** Shows the element's description, overview, peer
  **Relationships** (grouped by ordered endpoint pair, expandable when multiple
  file relationships share a pair), **Flows** touching the element, and direct
  children. A connection or a flow that only a draft has is dashed there too, and
  a drafted child is dimmed, as in the hierarchy. Selecting a component
  highlights its directly connected neighbor components on the map.
- **How it's built:** Shows declared `groma.technology` chips and the **Code**
  source outline (files and top-level functions, types, constructors, and methods
  per the [source outline contract](../../scanners/creating-a-plugin.md#source-outline)).
  Clicking a file or declaration opens the read-only source viewer at that line.
  Methods with duplicate-logic findings from `groma lint` show a **possible
  duplicates** warning that expands the matching operations and their `file:line`
  locations.
- **Tasks:** Appears on a component when at least one Backlog task touches it
  through a modified file or reference, grouped into **To do**, **In progress**,
  and **Done**.

## Map geometry and visual encoding

Core composes one shared `SheetScene` in grid cells (islands, container slabs,
component buildings, group zones, and orthogonal channel routes), and the browser
projects that fixed scene into SVG for **Iso**, **2D**, or **Layers**:

- **Islands and slabs:** Actors stand on the west island, internal systems in the
  center, and external systems on the east island. Inside each system, container
  slabs and component buildings are packed and relaxed so connected peers sit near
  each other with straight routes and clear channels.
- **Building dimensions:** Component file counts map to 1-5 stacked floors;
  lines of code map to floor height (`1-4` units); incoming and outgoing file
  interactions determine width and depth; and the dominant file extension selects
  the facade window pattern.
- **Virtual components:** A stable component without a source file stands on
  its container as a flat plate, lower than any building. Its details pane
  and search results say **Component · virtual**.
- **Origin and state:** Observed elements and current relationships use solid
  lines, as do virtual components. Drafted parts and connections use dashed lines.
- **Drafts:** Drafts speak in lines and never in colors, because blue, amber and
  red mean a comparison and green means the selection. Only a part that exists
  has a full body. [`iso/painting/drafts.ts`](../../../src/viewers/web/iso/painting/drafts.ts)
  owns the look:
  - A drafted part is dashed and hollow, as large as an ordinary part.
  - An approved part is the same on a solid foundation: the lowest part of the
    walls of a component, a person or an external system, and the corners of a
    system, container or group. In **2D** the foundation lies along the lower edge.
  - A part that a draft changes keeps its full body, with a dashed line around it.
  - A part that a draft takes away looks the same and is crossed out, together
    with everything on it.

The browser keeps the viewport-sized background grid outside the moving camera
group so pan, zoom, trackpad inertia, and smooth transitions between **Iso**,
**2D**, and **Layers** do not repaint the grid together with the scene.

## Live work and Backlog pins

When `config.json` enables the Backlog work source, mapped tasks appear as pins
on the element each task touched last (the owner of its newest modified file, or
its first referenced element) and in the bottom-center **Backlog.md Tasks** bar:

- When Git confirms that a file moved, the task follows its current owner within
  the same project. Its original references, modified files and diff stay intact.
- Each pin shows the assignee's badge (or a Backlog mark when unassigned), a
  progress ring for acceptance criteria, and the task ID.
- The bottom bar filters pins and task chips by configured workflow status
  (default and in-progress statuses start shown; the terminal status starts
  hidden).
- The Backlog mark on the bar, folded or open, is the tasks switch. One click
  takes every pin and task highlight off the map; the next brings them back with
  the status filters as they were. The mark is lit in the theme's highlight color
  while tasks are on and grey while they are off. While they are off, the status
  filters keep their choice and cannot change, and the count keeps the number
  they select.
- Clicking a pin or chip activates the task, highlights every element and outgoing
  route the task touches, and loads the full Backlog task record (including
  acceptance criteria, plan, references, and modified-file diffs) in the details
  pane. Multiple tasks can stay active together. A reference to a flow opens
  that flow's walkthrough; it places no pin.
- Selecting a task in the bottom bar centers its pin in the visible map and
  keeps your zoom. Clicking a pin directly leaves the map in place.

When Backlog embeds the map, its task panel takes the place of the details pane
below the header. Closing the task keeps the map where you left it. Opening a task
from a component's **Tasks** tab keeps the map still and returns you to that tab
when you close the task.
Refreshing the Backlog page in the same tab also keeps the map position and
zoom. Opening the link in a new tab frames the linked element.

On a combined map, each task keeps its own project's references and file paths.
Select an element reference or source file to jump to the element in that project,
or a flow reference to open that project's flow.
File changes come from that project's Git history. The map sends Backlog the
owning project and local task ID even when a task has no pin.
A combined map always includes the owning project in task links, even when
only one project has that ID. For example, `?task=shop:TASK-1` opens the shop
task and `?task=root:TASK-1` opens the root task. A link without an owner
cannot select a task on a combined map. Single-project links use `?task=TASK-1`.
Pins and chips show the short ID when it identifies just one task.

## URLs, iframe embedding, and live watches

The URL query string tracks the current view so any state can be shared by link:

- `from=<commit>` and `revision=<commit>` select history snapshots or comparisons.
- `revisions` opens the revision picker's commit list once. It is a request, not
  view state: the addresses the page writes afterwards leave it out.
- `actor=<id>`, `system=<id>`, `container=<id>`, `component=<id>`, `group=<id>`,
  `relationship=<source>/<target>`, `flow=<id>`, `step=<number>`, and `task=<id>`
  restore selections. `draft=<id>` opens a draft.
- `tab=how|tasks`, `file=<path>`, and `line=<number>` open the corresponding
  details tab and source location.
- `tag=<tag>` focuses a tag. Repeat it for more tags. The default is **any**.
- `match=all` requires every focused tag.
- `not=<tag>` excludes a tag. Repeat it for more exclusions. Tags change
  the map’s emphasis without moving the camera. Unknown tags are ignored.
- `view=iso|2d|layers`, `hide=...`, `theme=auto|<theme id>`, `hud=off`, and
  `inset=<pixels>` configure projection and chrome. A theme id the project does
  not enable is ignored, so the link falls back to the saved choice.

An embedding page (such as a slide deck or docs site) can drive an iframe without
reloading by posting `{ gromaView: '?component=<id>&tab=how' }` to the iframe
after receiving `{ gromaReady: true }`.

In live mode (`groma web`), watched source changes trigger the matching scanners
and smoothly blend the map into the updated placement without a page reload;
architecture Markdown edits and Backlog task updates refresh the world and work
pins over the same event stream.

### Backlog's search

Backlog relies on this contract on its architecture page. Groma and Backlog are
released separately, so the map changes its keys only when the address says
Backlog handles them:

- Backlog adds `search=backlog` next to `embed=backlog` in the map's address
  when it opens its own search for the map's `{ gromaOpenSearch: true }`
  message. The map posts that message to the parent page at its own origin,
  which is Backlog's.
- With both entries, `Cmd+K` and `Ctrl+K` belong to Backlog's search, as on
  every other Backlog page. The map posts `{ gromaOpenSearch: true }` to
  Backlog and closes its own search if it is open. Its search field shows no
  shortcut hint, Help lists only `/` to open it, and `/` and a click on the
  field still open it. The map keeps both entries in the addresses it writes
  and in its header links.
- Without `search=backlog`, as from a Backlog that predates the message, the
  map keeps its own `Cmd/Ctrl+K` search, its hint and its Help text.

## Settings and project review

- **Settings -> Plugins** (on a project's own live map, not on a combined superproject
  map) groups installed scanners, missing team
  selections, and detected recommendations (`groma scanner discover`), allowing
  you to install, restore, update, remove, or retry scanners without restarting
  `groma web`. See [Select scanners and check project readiness](../../scanners/setup.md).
- **Project review** shows a count when the live map has broken links, including
  when you open Architecture in Backlog without scanning first. **Broken links**
  shows missing files, files with no owner and flow steps without a relationship.
  Choose **Replace** to select a new source or target file, or **Remove** if the
  interaction is gone. Confirm the change in the dialog. Only the selected
  project’s link changes. A flow that still uses the link prevents removal.
  Read-only maps show the issues without the editing controls.
- **Duplicates** lets you compare similar operations side by side and navigate
  to their owning components on the map.
