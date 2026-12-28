---
type: C4 Component
title: Terminal navigation
status: stable
tags:
  - terminal
  - map
groma:
  id: tui-navigation
  parent: cli
  code:
    - scanner: typescript
      file: src/viewers/tui/navigation.ts
    - scanner: typescript
      file: src/viewers/tui/navigation-details.ts
    - scanner: typescript
      file: src/viewers/tui/navigation-history.ts
    - scanner: typescript
      file: src/viewers/tui/navigation-search.ts
    - scanner: typescript
      file: src/viewers/tui/navigation-tree.ts
      symbol: reduceTree
    - scanner: typescript
      file: src/viewers/tui/tree.ts
    - scanner: typescript
      file: src/viewers/tui/keys.ts
    - scanner: typescript
      file: src/viewers/tui/navigation-selection.ts
    - scanner: typescript
      file: src/viewers/tui/navigation-lit.ts
    - scanner: typescript
      file: src/viewers/tui/navigation-map.ts
    - scanner: typescript
      file: src/viewers/tui/map/camera.ts
    - scanner: typescript
      file: src/viewers/tui/map/stops.ts
    - scanner: typescript
      file: src/viewers/tui/map/pointer.ts
    - scanner: typescript
      file: src/viewers/tui/choices.ts
  color: yellow
  icon: pointer
description: Handles keyboard and pointer selection in the terminal map
---

Handles the keys and the mouse. Keeps the zoom, the chosen element or group, what the map lights, and the tree, search, details, and revision state. Finds the element an arrow key goes to and where the window of the map stands.

## Derived relationships

| Source | Target | Description | Technology |
| --- | --- | --- | --- |
| [src/viewers/tui/map/pointer.ts](../../../../../../src/viewers/tui/map/pointer.ts) | [src/viewers/tui/terminal-viewer.ts](../../../../../../src/viewers/tui/terminal-viewer.ts) | Invokes supplied callbacks: onClick, onDoubleClick, onPan, onZoom | typescript |
