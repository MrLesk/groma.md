# Terminal viewer

Run `groma view` to scan the repository and inspect its architecture in a
terminal. If the architecture directory, index, or project record is missing, an
interactive terminal offers initialization and scanner selection before scanning. Plain inspection
instead prints one actionable initialization message and exits.
A successful scan with no components points to `groma scanner setup` for a
coverage review. Source scanning uses the plugins selected for this project. Existing architecture stays navigable, and watched
source changes update the map. Startup failures report the actual issue without
a stack trace.

The map fills the terminal. The row above it shows where you are and the four
zooms. The rows below it describe what is lit, name what it uses and what uses
it, and list the keys that do something now. The hierarchy and the details open
beside the map when you ask for them.

With nothing lit, the middle one of those rows tells what you could do next. The
first of these that applies stands there:

1. A scanner needs attention, or no installed one matches the project.
2. Nobody has curated the first scan yet. The row then asks for your coding agent, in
   the words of the browser and of `groma scan`.
3. There is something else to say about the scanners, or the map has no components.
4. How many Backlog tasks have each status, or how many there are when the row is short.

A row about the scanners or the tasks starts with the key that opens them.

## Zooms

The map draws the shared sheet of the web map. Each of the first three zooms
opens one more C4 level, and the last one shows what the web map shows.

| Key | Zoom | What it draws |
| --- | --- | --- |
| `1` | System | Each system is a card: its description, how many containers and components it has, and the names of its containers. Actors and external systems are cards around it. |
| `2` | Containers | The systems are open. Each container is a card: its technology and description, how many components it has, and the names of its groups and of its components without one. |
| `3` | Components | The containers are open. Every component is one line in the list of its group or container, with its description on a second line where there is room. Actors and external systems are lists too. |
| `4` | Close-up | Every component is a card with its description, on its group and its container. |

The map opens at the closest of Components, Containers and System that shows
all of it, with nothing chosen.

Boxes keep the places they have on the web map, so you know where to look, and a
new file moves hardly any of them. System, Containers and Components are set out
for the room they have: a large one gets more text and wider ground, a small one
less. When even the tightest layout is too large, you move over the map. Only System and
Containers give up places before that, because they are for seeing everything at
once: boxes that stand side by side on the web map may then stand above each other.
Close-up gives every card room for three lines of description, whatever the
terminal has, so it is usually the largest.

Zooming takes what is chosen along. Where a zoom does not draw it, the box
around it is chosen in its place, and zooming closer returns to it.

The components of a system whose container is not identified stand in one
**Unidentified container** group on that system.

## Choosing and moving

Choosing an element or a group lights it, everything it uses, everything that
uses it, and the routes between them. The rest of the map fades. The rows below
the map describe it and name both sides. For a group, as for a container, only
what crosses its edge counts. Escape, or a click on open ground, chooses nothing.

An arrow key chooses the nearest element that way. One straight ahead wins over
a closer one off to the side. With nothing chosen, an arrow starts in the middle
of the window. From an open system, container or group it goes to the first
element inside.

Enter goes in: from an open system, container or group to the first element
inside, and from anything else one zoom closer. At Close-up it opens the details
of a component.

The map moves only as far as it takes to keep in view what is chosen.
Shift+arrow, the wheel and dragging move it without choosing anything. A map
that fits the window stays in its middle, and a larger one always fills it.

A click chooses the element or the group under it, and a second click goes in as
Enter does. Ctrl+wheel zooms at the pointer: what is under it stays there. A click
on the name of a zoom goes to that zoom.

`/` searches the elements and the stored groups. The map chooses the current
match, and zooms closer when it does not draw it yet. While nothing matches, the map
is as it was before the search, and Enter does not end the search.

## Panes

`t` opens the hierarchy at the left and `d` the details at the right, and the
pane gets the keys. The same key folds it again and returns to the map. A pane
opened this way stays open. Any other pane opens only while it is needed: while
it has the keys, or while the details show a flow, the project profile or the
keys box.

Panes stand beside the map and never cover it. The map is set out again for the
room beside them, so it still shows everything. When it does not fit there, its
boxes stay where they are and you move over it. When the map would keep fewer
than forty columns, a pane without the keys folds.

The hierarchy lists the authored flows above the architecture tree. The tree
uses `●` actor, `■` system, `▱` container, and `▪` component glyphs, with `▾` and
`▸` disclosure and `▌` for the current item. Enter chooses an element on the map
as a search does. The tree has no groups: while one is chosen, its container is
the current item.

Up/Down and k/j move the same selection or reading cursor. The view stays
still while that row is visible and follows only at its top or bottom edge.
Returning from a source or diff keeps the parent reading position.

## Details and flows

The details describe the chosen element or group, or the open flow. What does not
fit in one line wraps. Only the title in the frame is cut, and the rows around the map
show the name of what is chosen in full.
While they show an element and have the keys, Tab cycles through What and How, plus
Tasks for a component. Actors and groups have What alone, and a group lists its
members there. Opening another element always starts on What. What describes responsibility, relationships and authored
Flows; How shows technology and source; Tasks groups related
work by status. In the
How tab the Code section lists each file with its line count and the declarations
under it in authored order; Enter on a declaration opens the source read-only at
that line. A method with possible copies lists the other operations beneath it,
each with its name and file:line; similar copies note that they are not identical. A task record's modified files open their unified diff. Escape returns.
Task records, source and diffs share a reading layout with up to 80 text columns.
An open task keeps that width across focus changes when the hierarchy and a
readable map also fit.
When the terminal cannot fit a readable map beside it, the reader temporarily
takes that space. Closing the reader restores the normal pane layout.

The details list each ordered pair of the chosen element and a peer of its own
level once, with the distinct descriptions of every relationship it combines. A row
starts with `→` and the name of a peer it uses, or `←` and the name of one that uses it.
The footer shows the Space action for the focused pair.
Browsing a relationship row moves only its cursor, and shows the row with all its lines.
Up from the first one returns to the text above the list. Space toggles its highlight:
the map lights that pair alone, and the row lists each of its relationships with
its exact ends. Enter first highlights the row, then chooses the peer it names.
The pair stays lit there and through a zoom, and goes out when you choose another
element.

A flow row in the hierarchy previews its purpose and ordered steps while the
cursor is on it. Space or Enter opens the flow and lights its routes on the map,
with a dot traveling along each of them. Opening another replaces it. A lit flow
keeps the zoom and hides the task marks.

In the flow reader, Up and Down select steps; Up before the first step returns
to the complete path. `s` advances to the next step from anywhere. On the map
`●` marks the end a step starts from and `▶` the end it arrives at. The window
moves to show both ends, or only the second one when they are too far apart for
it. Enter inspects the step's To endpoint; Left inspects its From endpoint.
Escape from endpoint inspection returns to the same flow and step. `x` puts the
flow out.

## Work focus

A task marks every element it touches: `◇` for the default status, `◆` for work in
progress, `✓` for the final status. The mark stands in front of the element's
name, and a box with room also shows the task's id, with +N for the other shown
tasks there. Where several tasks meet, one in progress gives the mark, then one with
the default status. When a zoom does not draw an element, its tasks stand on the box
around it. A task touches the elements of its modified files and of its
References that contain an exact element ID or a repository-relative source file.

`w` gives both panes to Backlog tasks and keeps the zoom, the chosen element and the
flow for later. Tasks
follow the configured workflow statuses. Group headings show status. Rows show the full title and acceptance progress
as a pie glyph beside the exact completed/total count. To Do comes first and starts folded; In Progress starts
expanded and Done folded. Up and Down browse visible headers and tasks. Left and
Right fold or open a status group; Enter on a header toggles expansion. Folding a
selected task moves the cursor to its header.

The task under the cursor lights every element it touches and gives the mark
there, and the window moves to show them all, or the first one when they do not
fit. The row below the map names them. Above the file paths, the preview shows
up to eight lines of the first paragraph of the task description.

Each status with a task on the map has one toggle: Space on its header shows or
hides those tasks on the map. The default and intermediate statuses start shown,
while the final status starts hidden. List folding and map visibility are independent.

Enter on a task opens its full record.
The component Tasks tab opens that same record and lights the same elements; it shares browsing and
folding, but has no visibility controls. Within a
record, Up and Down move a visible reading cursor through every row, including
long definitions and notes. A file, element
or flow reference becomes selectable when its row is reached. Enter
opens that file diff or element, or lights that flow and opens its reader.
Escape from a diff restores the
same reading row; Escape from the record closes Work focus, as `w` does. Both record
entry points show title, description, acceptance criteria and Definition of Done
before execution status, assignees, plan, modified files, notes and comments.
Modified files show A (added), D (removed), M (modified), or · (unchanged), with
added/removed line counts and a Shared mark when another active task lists the
same file. The record and file reader use one task diff snapshot. Diff rows show
old/new line numbers, red/green change gutters and the same syntax tokens as the
web reader.

## Revision history

`h` gives the hierarchy pane to the current branch commits that changed the
architecture directory, newest first. They are read each time the list opens.
Each row shows the subject, short hash, and date. The selected subject wraps
so you can read it before opening the commit. `h` or Escape closes the list.

Enter opens a commit as a read-only world, and the list closes when the map shows
it. The top row names that revision, source inspection reads from the same commit,
and Backlog work is absent. Only opening a commit tells whether groma.md can read
it. One without the current project profile, for example, is then marked
Unsupported in the list, and the map stays as it is. With nothing lit, Escape
returns to the live architecture; its architecture and work watchers then resume
updating the map.

## Appearance

The map stands on the terminal's own background, with the colors of the web
map's light or dark theme, whichever suits that background, and an author's
colors on the elements that carry one. It follows a background that changes
while the viewer is open. A terminal that does not report its background gets dark
paper. The panes use the terminal's own foreground, background and palette, so
they follow its theme too.

- A system or a container that is open is an outline with its name in the top line.
- A group, and any list, is a filled ground with its name in the first line.
- A card has a bar at its left.
- A draft is hollow: its lines are dashed, it has no ground of its own, and in a
  list its mark is `▫` instead of `▪`.

What is lit is green. In a list, `●` marks the chosen name, `▶` a name it uses,
`◀` a name that uses it, and `↔` a name that does both. The keys box explains every mark.

Core supplies the relationships; the viewer finds their routes on the cells of
each zoom. Whoever follows a line from any start to any arrowhead reads a
relationship that exists:

- Everything from one box to another is one route. What goes back is another one.
- Routes share a line only when they all leave one box or all arrive at one box.
- Any others only cross at a right angle, and there the upright one stays whole.
- A route never crosses a box, its text, or the arrowhead of another route. It passes
  the start of another one only when there is hardly any other way, because it would
  seem to start there too.

A relationship whose ends are drawn as one box, or that finds no way between the
boxes and the other routes, has no route.

Components has no room for the routes between all its names, so it draws none until
something is lit. A route ends there at the edge of the list, beside the row of the
name. When several names share that row, the marks tell which of them are meant.
Names that share a row have no route between them.

A zoom grows the boxes out of where they were, and the window glides to what is
chosen. After that only the dots of a lit flow move.

## Keys

`?` opens the keys box, which explains every mark of the map and the keys. The last row
of the screen names the keys that matter now. On the map they stand in the order of their
use, because a narrow terminal leaves out the last ones that do not fit, but never `?`
and `q`.

- `+` and `-` zoom closer and out, `1` to `4` pick a zoom. Backspace also zooms out.
- Enter goes in: to the first element of an open system, container or group, else one
  zoom closer, and at Close-up to the details. In a pane it opens the row
  under the cursor: an element, task, flow, file or flow endpoint; on a task status it folds the group.
- Arrow keys choose on the map or move the cursor of the focused pane. They never move the keys into a pane.
  Shift+arrow moves the map.
- Space toggles a flow or a relationship, or a task status's map visibility in the hierarchy only.
- Tab changes the focused details pane's tabs.
- Escape goes back one step: out of the keys box, a source file or a diff, out of a
  task or a flow endpoint, and from a pane to the map. On the map it puts out
  everything lit, and with nothing lit it leaves a revision.
- `/` searches elements and groups; Enter keeps a match and Escape restores the prior view.
- `h` lists groma.md revisions, `w` opens Backlog tasks, `p` shows the project profile read-only.
- `t` and `d` open the hierarchy and the details, or fold the one that has the keys.
- `s` steps a flow and `x` puts it out.
- `r` refreshes. `q` and Ctrl+C exit.

The pane with the keys has an accented border and a heading that identifies where
they go. The chosen element stays green when a pane has them.

Refresh and live updates keep the zoom, the panes, the place of the window, an open
search, and what is chosen, the flow and the task while they still exist. The map moves
into its new layout the way a zoom does.

See the [interaction review examples](interaction-spec.md) for visual acceptance checks.

## Saved architecture without scanners

Opening an existing project always reads saved architecture. Available selected
scanners can refresh their evidence while missing or removed scanners' Code and
relationships remain saved. With no installed selections, scanning does nothing.
A failed active scanner reports its error and leaves the previous scan result.
Architecture edits and Backlog updates remain live independently.

Press `Shift+S` in the map, or `s` on the splash screen, to open **Plugins**. A warning means no installed scanner matches the detected project; a quiet
hint means some detected support is missing or uncertain. Settings show matched
files, package state and readiness. Add an exact npm/Git/local source, install a
confirmed recommendation, restore a missing package, remove a project selection,
check readiness or update a version explicitly. Successful changes update source
subscriptions without reopening the viewer. Removal keeps saved architecture.
See [scanner settings](../../scanners/setup.md) for status details.
