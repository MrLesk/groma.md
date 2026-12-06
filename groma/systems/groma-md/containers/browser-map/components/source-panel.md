---
type: C4 Component
title: Source panel
status: stable
tags:
  - web
groma:
  id: source-panel
  parent: browser-map
  code:
    - scanner: typescript
      file: src/viewers/web/source/control.ts
    - scanner: typescript
      file: src/viewers/web/source/view.ts
    - scanner: typescript
      file: src/viewers/web/source/highlight.ts
    - scanner: typescript
      file: src/viewers/web/source/diff-view.ts
  color: orange
  icon: code
description: Shows the selected source file with syntax and line emphasis
---

Shows the source file selected from component details. Highlights its syntax and requested source lines.

## Derived relationships

| Source | Target | Description | Technology |
| --- | --- | --- | --- |
| [src/viewers/web/source/control.ts](../../../../../../src/viewers/web/source/control.ts) | [src/viewers/web/render.ts](../../../../../../src/viewers/web/render.ts) | Invokes supplied callbacks: comparison, element, from, repaint, revision | typescript |
