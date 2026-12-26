# TUI interaction review examples

The [Terminal viewer guide](index.md) describes the behavior. These examples
judge whether it helps: an architect who opens `groma view` recognizes the web
map, can read every component's name, and follows architecture and work without
getting lost.

Compare actual screenshots and interactions with these examples. Use `tui-test`
for repeatable checks and a native terminal for font, theme and motion confirmation
when available. Passing tests alone is not visual acceptance.

Use a real project at 200x60 and 120x36, then shrink an open view to 80x30:

1. Open the map beside the web map in 2D. Everything is in view, and every system,
   container and group is found on the side where the web map has it. Add a file and
   scan: hardly anything moves.
2. Read every component's name at Components. Go through all four zooms and
   back. Each one is legible, and it is clear which box grew into what.
3. Choose components in the middle and at the edges with the arrows. An arrow goes
   where a glance at the screen says it goes. What the element uses and what uses it stands out
   on the map and in the rows below it. Choose a group with a click and with a search:
   it is described and lit as clearly.
4. Choose a component at Close-up, zoom out to System and closer again. The
   boxes around it are chosen on the way, and the same component at the end.
5. Follow one route at rest and one that is lit from end to end. It crosses no
   text, and no fork or crossing leaves a doubt about where it goes. Every arrowhead
   you can reach belongs to a relationship in the details.
6. Drag the map, turn the wheel, zoom at the pointer, and double click. The map
   stays under the hand, and what the pointer was on stays there.
7. Open the hierarchy and the details, and move between them and the map. It is
   clear which one has the keys. A map that was all in view still is, unless the
   panes leave it too little room, and the boxes come back when the panes close.
   Go through the details of an element with long names: nothing is cut off, and
   the row under the cursor shows with all its lines.
8. Open a flow from the hierarchy, step it, inspect both ends of a step, and
   return with Escape. The same step is still open. Clear it.
9. Open Work focus and a component's Tasks tab. Both open the same record. Open a
   modified file's diff and an architecture reference, and return to the same
   row. Closing Work focus brings back the chosen element and the panes.
10. Read a record and a source file at 80 text columns on a wide terminal and at
    the available width on a narrow one, then return to the map.
11. Tell systems, containers, groups, components and drafts apart by shape and
    line, without their colors. Repeat in a light and in a dark terminal.
12. Look at a mark on the map and find it in the keys box. At 80 columns the last row
    still tells how to choose, open, zoom, search and quit.
13. Open Advanced commands and Instructions from the launcher. Tab switches
    between list and reading focus. Arrows scroll content only in reading focus;
    j/k and page keys still scroll. Tab back restores command or guide navigation.
    The launcher keeps normal action selection without a reading mode.

Keep one lit flow and one selected task; do not add preview confirmation,
multiple task selection or floating panels.
