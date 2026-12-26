# Viewers

A viewer shows the one architecture world groma.md core already has: observed
boxes, the parts that drafts plan, and the relationships between them.
People use a viewer to judge a scan, look at a plan and walk the architecture.
Changes go through `groma draft`, `groma edit` and `groma accept`.

Viewers are plugins. The TUI is one plugin, not the product. A web page or
an MCP app would be the same kind of plugin. Core never knows which surface
is showing the world.

```text
ArchitectureWorld → placeMap (blueprint sheet) → TUI plugin
                            └──→ measuredSheetScene (adds its routes) → Web plugin
```

The sheet supplies architectural meaning, placement order, and source-file floors.
The TUI sets it out again in terminal cells at four zooms, each at the places the
sheet has. The first three open one C4 level each, with as much text as the terminal has
room for; the last one draws the components as the web map does. A relationship whose end a zoom does
not draw joins the box around that end. The TUI finds its own routes between these boxes,
so its host does not compute those of the sheet.

The web map paints the whole world at once as one isometric blueprint
sheet: flat islands for actors, external systems and each internal system,
low container slabs, buildings (components whose height and shape follow
the observed code, round buildings for actors, pills for external
systems), and one route per authored relationship.

A viewer never reads architecture Markdown or walks `groma/` directories.
Core composes the blueprint sheet before either viewer receives it. The web uses
its whole-cell geometry; the TUI derives the layouts described above.
A live host starts the same watch as `groma scan --watch`
in-process and reloads the architecture and sheet after each fold. It also
reloads them when architecture Markdown changes. `groma web` runs one scan before it opens the map;
`groma view` opens the map first and runs that scan behind it.
A live host asks the work source that `config.json` lists for active tasks and
refreshes them when a task file
changes: the TUI marks tasks on every element they touch, while the web
stands each task's pins on the element it touched last. A work refresh projects
onto the cached map instead of composing another sheet. A failed Backlog read
leaves the map available. A project whose `config.json` lists no work source, or
whose work source is missing on this computer, such as Backlog.md without its CLI,
shows empty work.
Standalone Groma needs a Backlog CLI that supports
`task list --json --project . --watch` and `task view <id> --json --project .`.
If the CLI rejects a required option, Groma suggests running
`npm install -g backlog.md` in the terminal. It does not install updates or read Backlog storage.
Selection never changes world geometry. The web starts fitted to the whole map;
the TUI starts at the closest zoom that shows all of it. Routes stay on the map. One authored
relationship is one route; on the TUI, all relationships from one box of a zoom
to another share one route. Parents
are connected because a child is; viewers do not need a second row.
A relationship's description is the tooltip of its route on the web. On the TUI
it stands in the details.

The Web renderer boundary is deliberately narrow. Projection, camera,
paint, hit testing, selection and the lit flow belong to the Web surface.
Footprints, floors, shapes, islands, zones, slabs and routes belong
to Core's sheet; the web server ships the world, its sheet, the active
Backlog tasks and their pins together as one payload. The
Web renderer may not move a footprint or reroute a relationship.

Both plugins share authored flow membership, relationship captions, sibling
order and the containment tree from `src/viewers/` and `src/element-order.ts`.
A relationship describes a standing collaboration. A `Groma Flow` record
explains one scenario with ordered From, To, and Action steps. Each step
references exactly one existing directed relationship; omitted connections
never join the flow. A selected flow and step are viewer state. The record
belongs to the architecture model but adds no C4 element or geometry.

See [Creating a viewer plugin](creating-a-plugin.md) for the shared
boundary.

## Viewer plugins

- [TUI](tui/index.md)
- [Web](web/index.md)
