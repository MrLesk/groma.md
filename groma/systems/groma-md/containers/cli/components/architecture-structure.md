---
type: C4 Component
title: Architecture structure
status: stable
tags:
  - core
  - authoring
groma:
  id: architecture-structure
  parent: cli
  code:
    - scanner: typescript
      file: src/curate.ts
    - scanner: typescript
      file: src/group.ts
    - scanner: typescript
      file: src/curate-rename.ts
    - scanner: typescript
      file: src/curate-rewrites.ts
    - scanner: typescript
      file: src/movable.ts
      symbol: moveBlocker
    - scanner: typescript
      file: src/group-model.ts
      symbol: resolveGroups
    - scanner: typescript
      file: src/group-upgrade.ts
      symbol: upgradeGroupFields
    - scanner: typescript
      file: src/relink.ts
      symbol: relinkElement
  color: blue
  icon: tree
description: Moves, combines, renames, and groups architecture elements
---

Moves, combines, and renames architecture elements while preserving source ownership and links. Owns standalone Groma Group records, upgrades legacy 0.7 member group fields in memory, and checks that structural edits preserve authored meaning.
