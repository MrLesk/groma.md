---
type: C4 Component
title: Static export
status: stable
tags:
  - web
  - map
  - personalization
groma:
  id: web-export
  parent: cli
  code:
    - scanner: typescript
      file: src/viewers/web/export.ts
  color: orange
  icon: release
description: Writes standalone working-tree, revision, comparison, or tag-filtered maps
---

Packages the working tree, an explicit commit, a two-commit comparison, or a tag-filtered subset as a read-only static site with per-theme social preview PNGs and no task data or server dependency.

## Relationships

| Source | Target | Description | Technology |
| --- | --- | --- | --- |
| [src/viewers/web/export.ts](../../../../../../src/viewers/web/export.ts) | [src/viewers/web/sharing/images.ts](../../../../../../src/viewers/web/sharing/images.ts) | Writes cover images | Function call |
