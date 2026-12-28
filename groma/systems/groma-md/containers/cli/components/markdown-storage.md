---
type: C4 Component
title: Markdown storage
status: stable
tags:
  - core
  - authoring
groma:
  id: markdown-storage
  parent: cli
  code:
    - scanner: typescript
      file: src/architecture-reader.ts
    - scanner: typescript
      file: src/architecture-markdown.ts
    - scanner: typescript
      file: src/markdown-emitter.ts
    - scanner: typescript
      file: src/groma-filesystem.ts
    - scanner: typescript
      file: src/element-links.ts
    - scanner: typescript
      file: src/assets.ts
  color: blue
  icon: document
description: Reads and writes OKF architecture Markdown under a shared project lock
---

Reads and writes architecture records atomically in the selected Groma folder under a bounded local lock and write revision. Formats and maintains titled element links with hover IDs while keeping prose and custom sections in ordinary Markdown.
