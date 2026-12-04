---
type: C4 Component
title: Plain output paging
status: stable
tags:
  - core
groma:
  id: output-paging
  parent: cli
  code:
    - scanner: typescript
      file: src/list-window.ts
  color: blue
  icon: table
description: Pages long command output and prints how to continue
---

Selects a page from command results and provides the continuation position for the next request.
