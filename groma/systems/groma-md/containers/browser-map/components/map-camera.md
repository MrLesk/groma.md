---
type: C4 Component
title: Camera control
status: stable
tags:
  - map
  - web
groma:
  id: map-camera
  parent: browser-map
  code:
    - scanner: typescript
      file: src/viewers/web/iso/camera/camera.ts
    - scanner: typescript
      file: src/viewers/web/iso/camera/motion.ts
    - scanner: typescript
      file: src/viewers/web/iso/camera/pointer.ts
    - scanner: typescript
      file: src/viewers/web/iso/camera/layer.ts
    - scanner: typescript
      file: src/viewers/web/iso/camera/session.ts
    - scanner: typescript
      file: src/viewers/web/iso/camera/focus.ts
      symbol: createCameraFocus
  color: orange
  icon: camera
description: Fits, pans and zooms the browser map camera
---

Fits, pans, and zooms the map. Handles pointer input and moves the camera with the view transition. Moves a cached picture of the map with the camera, draws a zoom-out's destination first, and rebuilds the picture sharp once the map settles.

## Derived relationships

| Source | Target | Description | Technology |
| --- | --- | --- | --- |
| [src/viewers/web/iso/camera/layer.ts](../../../../../../src/viewers/web/iso/camera/layer.ts) | [src/viewers/web/iso/painting/map.ts](../../../../../../src/viewers/web/iso/painting/map.ts) | Invokes supplied callbacks: drawCamera, moveStarted, settled | typescript |
| [src/viewers/web/iso/camera/pointer.ts](../../../../../../src/viewers/web/iso/camera/pointer.ts) | [src/viewers/web/render.ts](../../../../../../src/viewers/web/render.ts) | Invokes supplied callbacks: orbit, orbiting, select, tool | typescript |
| [src/viewers/web/iso/camera/session.ts](../../../../../../src/viewers/web/iso/camera/session.ts) | [src/viewers/web/render.ts](../../../../../../src/viewers/web/render.ts) | Invokes supplied callbacks: bounds, focus, frame, move | typescript |
