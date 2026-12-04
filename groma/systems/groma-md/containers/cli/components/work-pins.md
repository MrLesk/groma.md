---
type: C4 Component
title: Task map links
status: stable
tags:
  - work
  - map
groma:
  id: work-pins
  parent: cli
  code:
    - scanner: typescript
      file: src/work/pins.ts
    - scanner: typescript
      file: src/work/status-filter.ts
  color: red
  icon: ticket
description: Pins tasks onto the components that own their source files
---

Links tasks to architecture elements through file ownership and element references. Keeps the selected task status filters.
