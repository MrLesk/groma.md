---
type: C4 Component
title: Start screen
status: stable
tags:
  - core
  - terminal
groma:
  id: welcome-screen
  parent: cli
  code:
    - scanner: typescript
      file: src/welcome.ts
    - scanner: typescript
      file: src/welcome/model.ts
    - scanner: typescript
      file: src/welcome/view.ts
    - scanner: typescript
      file: src/empty-world.ts
  color: blue
  icon: home
description: Shows project state and the commands that open a viewer or settings
---

Shows the project state and the available commands. Opens the selected viewer or settings screen.
