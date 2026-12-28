---
type: C4 Component
title: Terminal drawing
status: stable
tags:
  - terminal
  - map
groma:
  id: tui-paint
  parent: cli
  code:
    - scanner: typescript
      file: src/viewers/tui/atoms/colors.ts
    - scanner: typescript
      file: src/viewers/tui/atoms/text.ts
      symbol: text
    - scanner: typescript
      file: src/viewers/tui/atoms/theme.ts
    - scanner: typescript
      file: src/viewers/tui/map/drawing/boxes.ts
    - scanner: typescript
      file: src/viewers/tui/map/drawing/cells.ts
    - scanner: typescript
      file: src/viewers/tui/map/drawing/empty.ts
      symbol: drawEmptyWorld
    - scanner: typescript
      file: src/viewers/tui/map/drawing/marks.ts
    - scanner: typescript
      file: src/viewers/tui/map/drawing/morph.ts
      symbol: paintMorph
    - scanner: typescript
      file: src/viewers/tui/map/drawing/names.ts
      symbol: drawName
    - scanner: typescript
      file: src/viewers/tui/map/drawing/paint.ts
    - scanner: typescript
      file: src/viewers/tui/map/drawing/pen.ts
      symbol: Pen
    - scanner: typescript
      file: src/viewers/tui/map/drawing/routes.ts
    - scanner: typescript
      file: src/viewers/tui/map/lit.ts
    - scanner: typescript
      file: src/viewers/tui/map/moving-map.ts
      symbol: MovingMap
  color: yellow
  icon: map
description: Draws one zoom of the terminal map with the colors of the web themes
---

Paints one zoom of the map into terminal cells: the open ground, the boxes and names, the routes between them, and the marks of tasks and flow steps. Mixes the colors of the web themes with the background the terminal reports, draws what is lit in the brand green, and lets the rest fade. Grows the boxes from one zoom into the next and moves dots along the routes of a lit flow.
