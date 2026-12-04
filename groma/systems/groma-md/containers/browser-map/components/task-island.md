---
type: C4 Component
title: Task panels
status: stable
tags:
  - work
  - web
groma:
  id: task-island
  parent: browser-map
  code:
    - scanner: typescript
      file: src/viewers/web/work/island.ts
    - scanner: typescript
      file: src/viewers/web/work/component-tasks.ts
    - scanner: typescript
      file: src/viewers/web/work/selection.ts
    - scanner: typescript
      file: src/viewers/web/work/summary.ts
  color: red
  icon: board
description: Shows task counts and work lists beside the browser map
---

Shows task counts, lists, and component work. Updates the map when the selected task or status filters change.

## Derived relationships

| Source | Target | Description | Technology |
| --- | --- | --- | --- |
| [src/viewers/web/work/island.ts](../../../../../../src/viewers/web/work/island.ts) | [src/viewers/web/render.ts](../../../../../../src/viewers/web/render.ts) | Invokes supplied callback: paintTaskHighlights | typescript |
