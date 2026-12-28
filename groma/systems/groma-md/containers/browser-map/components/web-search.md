---
type: C4 Component
title: Architecture search panel
status: stable
tags:
  - web
groma:
  id: web-search
  parent: browser-map
  code:
    - scanner: typescript
      file: src/viewers/web/search/control.ts
      symbol: createSearchControl
    - scanner: typescript
      file: src/viewers/web/search/model.ts
    - scanner: typescript
      file: src/viewers/web/search/session.ts
      symbol: createSearchSession
    - scanner: typescript
      file: src/viewers/web/search/view.ts
  color: orange
  icon: search
description: Searches elements and tasks from the browser map
---

Searches architecture elements and tasks. Opens the selected result and restores the previous view when search closes.

## Derived relationships

| Source | Target | Description | Technology |
| --- | --- | --- | --- |
| [src/viewers/web/search/session.ts](../../../../../../src/viewers/web/search/session.ts) | [src/viewers/web/render.ts](../../../../../../src/viewers/web/render.ts) | Invokes supplied callbacks: anchorOf, apply, openTask, previewMap, snapshot, taskElements | typescript |
