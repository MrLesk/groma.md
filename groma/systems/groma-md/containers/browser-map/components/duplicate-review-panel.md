---
type: C4 Component
title: Duplicate review panel
status: stable
tags:
  - web
  - scanning
groma:
  id: duplicate-review-panel
  parent: browser-map
  code:
    - scanner: typescript
      file: src/viewers/web/review/control.ts
    - scanner: typescript
      file: src/viewers/web/duplicates/control.ts
      symbol: createDuplicatesControl
    - scanner: typescript
      file: src/viewers/web/duplicates/model.ts
    - scanner: typescript
      file: src/viewers/web/duplicates/view.ts
  color: violet
  icon: copy
description: Shows possible duplicate operations and their source comparison
---

Shows possible copies of source operations. Lets the user compare their code before deciding whether a change is needed.

## Derived relationships

| Source | Target | Description | Technology |
| --- | --- | --- | --- |
| [src/viewers/web/review/control.ts](../../../../../../src/viewers/web/review/control.ts) | [src/viewers/web/render.ts](../../../../../../src/viewers/web/render.ts) | Invokes supplied callback: world | typescript |
