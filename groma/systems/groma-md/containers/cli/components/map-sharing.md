---
type: C4 Component
title: Map sharing
status: stable
tags:
  - web
  - personalization
groma:
  id: map-sharing
  parent: cli
  code:
    - scanner: typescript
      file: src/viewers/web/sharing/cover.ts
    - scanner: typescript
      file: src/viewers/web/sharing/images.ts
      symbol: generateCover
    - scanner: typescript
      file: src/viewers/web/sharing/metadata.ts
  technology: TypeScript, resvg WebAssembly
  color: orange
  icon: image
description: Renders shareable map cover PNGs and Open Graph metadata
---

Renders a 1200x630 cover SVG of the map for each enabled UI theme, rasterizes PNGs in process with bundled resvg WebAssembly and DejaVu fonts, and emits Open Graph page and image metadata for live and static delivery.
