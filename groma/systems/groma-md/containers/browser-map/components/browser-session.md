---
type: C4 Component
title: Browser session
status: stable
tags:
  - web
  - personalization
groma:
  id: browser-session
  parent: browser-map
  code:
    - scanner: typescript
      file: src/viewers/web/render.ts
    - scanner: typescript
      file: src/viewers/web/selection.ts
    - scanner: typescript
      file: src/viewers/web/url.ts
    - scanner: typescript
      file: src/viewers/web/embedding.ts
      symbol: listenForEmbeddedViews
  color: orange
  icon: browser
description: Keeps browser controls in sync with architecture and task state
---

Connects browser controls to the current architecture and task state. Updates the selection and page address when the map changes.

## Relationships

| Source | Target | Description | Technology |
| --- | --- | --- | --- |
| [src/viewers/web/render.ts](../../../../../../src/viewers/web/render.ts) | [src/viewers/web/iso/painting/map.ts](../../../../../../src/viewers/web/iso/painting/map.ts) | Draws the map | Function call |
