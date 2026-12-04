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
      file: src/viewers/tui/panes/chrome.ts
    - scanner: typescript
      file: src/viewers/tui/panes/code.ts
    - scanner: typescript
      file: src/viewers/tui/panes/details.ts
    - scanner: typescript
      file: src/viewers/tui/panes/hierarchy.ts
    - scanner: typescript
      file: src/viewers/tui/panes/text.ts
  color: yellow
  icon: display
description: Shows the terminal tree, details and source beside the map
---

Shows the architecture tree, component details, and source text beside the map. Fits the panels to the terminal size.

## Derived relationships

| Source | Target | Description | Technology |
| --- | --- | --- | --- |
| [src/viewers/tui/panes/screen.ts](../../../../../../src/viewers/tui/panes/screen.ts) | [src/viewers/tui/terminal-viewer.ts](../../../../../../src/viewers/tui/terminal-viewer.ts) | Invokes supplied callbacks: onHierarchyRow, onMapCell, onMapPan | typescript |
