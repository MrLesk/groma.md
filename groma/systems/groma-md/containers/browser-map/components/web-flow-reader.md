---
type: C4 Component
title: Flow reader
status: stable
tags:
  - web
  - map
groma:
  id: web-flow-reader
  parent: browser-map
  code:
    - scanner: typescript
      file: src/viewers/web/flow/list.ts
      symbol: createFlowList
    - scanner: typescript
      file: src/viewers/web/flow/reader.ts
    - scanner: typescript
      file: src/viewers/web/flow/row.ts
    - scanner: typescript
      file: src/viewers/web/flow/state.ts
  color: orange
  icon: workflow
description: Lists authored flows and highlights the selected steps
---

Lists the authored flows and their ordered steps. Highlights the selected flow and returns to the previous map selection.
