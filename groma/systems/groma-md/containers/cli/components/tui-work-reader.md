---
type: C4 Component
title: Terminal task reader
status: stable
tags:
  - terminal
  - map
  - work
groma:
  id: tui-work-reader
  parent: cli
  code:
    - scanner: typescript
      file: src/viewers/tui/work/model.ts
    - scanner: typescript
      file: src/viewers/tui/work/navigation.ts
    - scanner: typescript
      file: src/viewers/tui/work/rows.ts
      symbol: taskRows
  color: red
  icon: ticket
description: Lists tasks by status and component in the terminal
---

Shows tasks by status and component. Handles task selection and task list navigation.
