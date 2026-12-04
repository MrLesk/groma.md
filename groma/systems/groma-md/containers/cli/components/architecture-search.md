---
type: C4 Component
title: Architecture search
status: stable
tags:
  - map
  - web
  - terminal
groma:
  id: architecture-search
  parent: cli
  code:
    - scanner: typescript
      file: src/search.ts
  color: yellow
  icon: search
description: Indexes architecture elements for viewer search
---

Builds a shared search index for architecture elements. Returns matching elements with their parent paths.
