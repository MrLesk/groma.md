---
type: C4 Component
title: Work source contract
status: stable
tags:
  - work
  - plugins
groma:
  id: work-source-contract
  parent: cli
  code:
    - scanner: typescript
      file: packages/work-source/src/index.ts
  color: red
  icon: contract
description: Defines the plugin contract for reading project tasks
---

Defines task records and update subscriptions for work source plugins. Supplies an empty result when no work source is active.
