---
type: C4 Component
title: Map grid
status: stable
tags:
  - map
  - web
groma:
  id: map-grid
  parent: browser-map
  code:
    - scanner: typescript
      file: src/viewers/web/iso/grid.ts
  color: orange
  icon: grid
description: Draws the graph-paper grid under the browser map
---

Paints a camera-aligned grid in the map viewport. The pattern stays on the ground plane as the view pans, zooms or switches projection.
