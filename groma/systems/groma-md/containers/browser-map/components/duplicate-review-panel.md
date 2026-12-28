---
type: C4 Component
title: Project review panel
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
    - scanner: typescript
      file: src/viewers/web/review/links.ts
    - scanner: typescript
      file: src/viewers/web/review/repair.ts
      symbol: openLinkRepair
  color: violet
  icon: copy
description: Reviews broken architecture links and possible duplicate operations
---

Shows missing files, files without an owner and flow steps without a relationship. A developer can choose a replacement file or remove an obsolete link after checking the project and source paths. Developers can also compare similar operations and open their source on the map.

## Derived relationships

| Source | Target | Description | Technology |
| --- | --- | --- | --- |
| [src/viewers/web/duplicates/control.ts](../../../../../../src/viewers/web/duplicates/control.ts) | [src/viewers/web/render.ts](../../../../../../src/viewers/web/render.ts) | Invokes supplied callbacks: navigate, revision, world | typescript |
| [src/viewers/web/review/control.ts](../../../../../../src/viewers/web/review/control.ts) | [src/viewers/web/render.ts](../../../../../../src/viewers/web/render.ts) | Invokes supplied callbacks: revision, world | typescript |
