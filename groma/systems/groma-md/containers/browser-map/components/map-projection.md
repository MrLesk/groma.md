---
type: C4 Component
title: Map projection
status: stable
tags:
  - map
  - web
groma:
  id: map-projection
  parent: browser-map
  code:
    - scanner: typescript
      file: src/viewers/web/iso/projection/project.ts
    - scanner: typescript
      file: src/viewers/web/iso/projection/blueprint.ts
    - scanner: typescript
      file: src/viewers/web/iso/projection/separation.ts
  color: orange
  icon: layers
description: Projects the layout into isometric, 2D and layer views
---

Converts the flat layout into isometric, 2D, and layer views. Separates the architecture layers without changing the stored model.
