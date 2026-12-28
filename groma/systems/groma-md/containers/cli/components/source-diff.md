---
type: C4 Component
title: Task change reader
status: stable
tags:
  - work
  - history
  - web
  - terminal
groma:
  id: source-diff
  parent: cli
  code:
    - scanner: typescript
      file: src/viewers/source/diff.ts
    - scanner: typescript
      file: src/viewers/source/diff-lines.ts
  color: yellow
  icon: diff
description: Reads the file differences attached to a selected task
---

Reads the file changes associated with a task. Prepares the source line differences for the viewers.
