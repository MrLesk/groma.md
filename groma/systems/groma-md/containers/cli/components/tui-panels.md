---
type: C4 Component
title: Terminal panels
status: stable
tags:
  - terminal
  - map
groma:
  id: tui-panels
  parent: cli
  code:
    - scanner: typescript
      file: src/viewers/tui/panes/screen.ts
    - scanner: typescript
      file: src/viewers/tui/panes/view.ts
      symbol: screenView
    - scanner: typescript
      file: src/viewers/tui/panes/code.ts
    - scanner: typescript
      file: src/viewers/tui/panes/details.ts
    - scanner: typescript
      file: src/viewers/tui/panes/hierarchy.ts
    - scanner: typescript
      file: src/viewers/tui/panes/text.ts
    - scanner: typescript
      file: src/viewers/tui/panes/bands.ts
    - scanner: typescript
      file: src/viewers/tui/panes/hints.ts
      symbol: keysLine
    - scanner: typescript
      file: src/viewers/tui/layout.ts
  color: yellow
  icon: display
description: Shows the rows around the terminal map, and the tree, details and source beside it
---

Shows the architecture tree, component details, and source text beside the map. The row above the map holds the path and the zooms; the rows below it describe what is lit and list the current keys. Fits the panels to the terminal size.

## Derived relationships

| Source | Target | Description | Technology |
| --- | --- | --- | --- |
| [src/viewers/tui/panes/screen.ts](../../../../../../src/viewers/tui/panes/screen.ts) | [src/viewers/tui/terminal-viewer.ts](../../../../../../src/viewers/tui/terminal-viewer.ts) | Invokes supplied callback: onHierarchyRow | typescript |
