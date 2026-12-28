---
type: C4 Component
title: Map highlighting
status: stable
tags:
  - map
  - web
groma:
  id: map-highlights
  parent: browser-map
  code:
    - scanner: typescript
      file: src/viewers/web/iso/highlights.ts
      symbol: createMapHighlights
  color: orange
  icon: target
description: Emphasises the current flow, task and neighbour components
---

Combines the current flow, task and component-neighbor highlights. Updates map emphasis while keeping navigation and the selected details intact.
