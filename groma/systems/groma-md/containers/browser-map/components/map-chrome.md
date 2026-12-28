---
type: C4 Component
title: Map controls
status: stable
tags:
  - web
  - map
groma:
  id: map-chrome
  parent: browser-map
  code:
    - scanner: typescript
      file: src/viewers/web/chrome/shell.ts
    - scanner: typescript
      file: src/viewers/web/chrome/shortcuts.ts
    - scanner: typescript
      file: src/viewers/web/chrome/stats.ts
    - scanner: typescript
      file: src/viewers/web/chrome/empty.ts
    - scanner: typescript
      file: src/viewers/web/chrome/map-view.ts
    - scanner: typescript
      file: src/viewers/web/chrome/credits.ts
    - scanner: typescript
      file: src/viewers/web/chrome/frame.ts
  color: orange
  icon: display
description: Browser toolbar, side panels and keyboard shortcuts
---

Shows the map toolbar and side panels. Handles keyboard shortcuts, panel expansion and empty map states, and measures the frame the visible chrome leaves for the camera. The map-view control defines the projection and filter configuration shared by URLs and browser localStorage; the browser session applies it to map motion and visibility.
