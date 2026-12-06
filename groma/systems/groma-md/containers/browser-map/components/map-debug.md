---
type: C4 Component
title: Map diagnostics
status: stable
tags:
  - web
  - map
groma:
  id: map-debug
  parent: browser-map
  code:
    - scanner: typescript
      file: src/viewers/web/chrome/map-debug.ts
  color: orange
  icon: gauge
description: Shows frame rate and layout measurements for map development
---

Shows rendering time, frame rate, and map measurements for development checks.
