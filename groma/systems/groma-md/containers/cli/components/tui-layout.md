---
type: C4 Component
title: Terminal layout
status: stable
tags:
  - terminal
  - map
groma:
  id: tui-layout
  parent: cli
  code:
    - scanner: typescript
      file: src/viewers/tui/map/layout/arrangement.ts
    - scanner: typescript
      file: src/viewers/tui/map/layout/arranger.ts
    - scanner: typescript
      file: src/viewers/tui/map/layout/cuts.ts
    - scanner: typescript
      file: src/viewers/tui/map/layout/densities.ts
    - scanner: typescript
      file: src/viewers/tui/map/layout/layout.ts
    - scanner: typescript
      file: src/viewers/tui/map/layout/pack.ts
    - scanner: typescript
      file: src/viewers/tui/map/layout/parts.ts
    - scanner: typescript
      file: src/viewers/tui/map/layout/text.ts
    - scanner: typescript
      file: src/viewers/tui/map/map.ts
    - scanner: typescript
      file: src/viewers/tui/map/zoom.ts
    - scanner: typescript
      file: src/viewers/tui/map/bounds.ts
  color: yellow
  icon: blueprint
description: Sets the shared sheet out in terminal cells at four zooms
---

Receives the shared sheet, a zoom and the room for the map. Decides what the zoom draws: systems, containers, components as names in lists, or components as cards. Cuts the boxes in two along the gaps of the sheet, over and over, and picks the sizes that fit the room and show the most text. The boxes keep the places of the sheet. Only where all systems or containers do not fit otherwise, boxes that stand side by side there may stand above each other. Each zoom is set out once per sheet and room.
