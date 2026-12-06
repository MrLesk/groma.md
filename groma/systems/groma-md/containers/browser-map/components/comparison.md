---
type: C4 Component
title: Revision comparison
status: stable
tags:
  - web
  - history
groma:
  id: comparison
  parent: browser-map
  code:
    - scanner: typescript
      file: src/viewers/web/comparison/control.ts
    - scanner: typescript
      file: src/viewers/web/comparison/tree.ts
    - scanner: typescript
      file: src/viewers/web/comparison/details.ts
  color: blue
  icon: diff
description: Compares two architecture snapshots in the browser map
---

Shows added, modified, and removed elements and relationships across two commits or the working tree. Filters changes by status, steps through changed items, and highlights prose and unified file diffs in details.
