---
type: C4 Component
title: Terminal routes
status: stable
tags:
  - terminal
  - map
groma:
  id: tui-routes
  parent: cli
  code:
    - scanner: typescript
      file: src/viewers/tui/map/routes/directions.ts
    - scanner: typescript
      file: src/viewers/tui/map/routes/obstacles.ts
    - scanner: typescript
      file: src/viewers/tui/map/routes/router.ts
    - scanner: typescript
      file: src/viewers/tui/map/routes/traffic.ts
      symbol: Traffic
    - scanner: typescript
      file: src/viewers/tui/map/routes/way-finder.ts
      symbol: WayFinder
    - scanner: typescript
      file: src/viewers/tui/map/routes/wires.ts
  color: yellow
  icon: route
description: Finds the routes between the boxes of the terminal map
---

Gives each pair of boxes that a zoom draws one route for all relationships that go the same way. Searches its way over terminal cells, around every box and text. Routes share a line only when they all leave one box or all arrive at one box; any others only cross at a right angle. So whoever follows a line to an arrowhead reads a relationship that exists.
