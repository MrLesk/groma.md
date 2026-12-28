---
type: C4 Component
title: Terminal flow reader
status: stable
tags:
  - terminal
  - map
groma:
  id: tui-flow-reader
  parent: cli
  code:
    - scanner: typescript
      file: src/viewers/tui/flow-navigation.ts
      symbol: reduceFlowReading
  color: yellow
  icon: workflow
description: Opens a flow in the terminal and steps through it
---

Opens one authored flow at a time, steps through it, and leads to the element at either end of a step. The map lights the routes of the flow or of its step.
