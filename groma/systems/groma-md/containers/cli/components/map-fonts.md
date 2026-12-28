---
type: C4 Component
title: Map fonts
status: stable
tags:
  - web
  - map
groma:
  id: map-fonts
  parent: cli
  code:
    - scanner: typescript
      file: src/viewers/web/atoms/fonts/index.ts
  color: orange
  icon: text
description: Embeds DejaVu font faces for browser pages and cover PNGs
---

Reads the bundled DejaVu Sans and DejaVu Sans Mono faces on the host to emit self-contained base64 @font-face CSS for HTML pages and raw font buffers for in-process cover image rendering.
