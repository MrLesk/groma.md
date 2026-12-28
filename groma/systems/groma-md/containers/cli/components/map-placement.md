---
type: C4 Component
title: Map placement
status: stable
tags:
  - map
  - core
groma:
  id: map-placement
  parent: cli
  code:
    - scanner: typescript
      file: src/sheet/building.ts
    - scanner: typescript
      file: src/sheet/compose.ts
    - scanner: typescript
      file: src/sheet/drafts/boxes.ts
    - scanner: typescript
      file: src/sheet/drafts/insert.ts
    - scanner: typescript
      file: src/sheet/drafts/lay.ts
      symbol: placeMap
    - scanner: typescript
      file: src/sheet/drafts/surface.ts
    - scanner: typescript
      file: src/sheet/forces.ts
    - scanner: typescript
      file: src/sheet/grid.ts
    - scanner: typescript
      file: src/sheet/measure.ts
    - scanner: typescript
      file: src/sheet/pack-forces.ts
      symbol: balance
    - scanner: typescript
      file: src/sheet/pack-paths.ts
      symbol: PackingPaths
    - scanner: typescript
      file: src/sheet/pack.ts
    - scanner: typescript
      file: src/sheet/place.ts
      symbol: placeWorld
    - scanner: typescript
      file: src/sheet/rank.ts
      symbol: flowRanks
    - scanner: typescript
      file: src/sheet/scene.ts
    - scanner: typescript
      file: src/sheet/types.ts
    - scanner: typescript
      file: src/sheet/drafts/layer.ts
    - scanner: typescript
      file: src/sheet/drafts/places.ts
      symbol: settledPlaces
    - scanner: typescript
      file: src/sheet/drafts/seam.ts
    - scanner: typescript
      file: src/sheet/drafts/settle.ts
      symbol: settle
    - scanner: typescript
      file: src/sheet/drafts/wish.ts
      symbol: wishFor
    - scanner: typescript
      file: src/sheet/name-order.ts
    - scanner: typescript
      file: src/shared-islands.ts
  color: blue
  icon: blueprint
description: Places systems, containers, groups and components on the shared map sheet
---

Measures and places systems, containers, groups, and components. Reserves space for the connections before it places the map.
