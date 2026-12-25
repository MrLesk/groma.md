---
type: C4 Component
title: Scanner execution
status: stable
tags:
  - scanning
  - plugins
groma:
  id: scanner-registry
  parent: cli
  code:
    - scanner: typescript
      file: src/scanner/registry.ts
    - scanner: typescript
      file: src/scanner/scan-thread.ts
    - scanner: typescript
      file: src/scanner/scan-thread-worker.ts
    - scanner: typescript
      file: src/scanner/import-scanner.ts
      symbol: importScanner
  color: violet
  icon: plugin
description: Loads selected scanner plugins and collects their results
---

Loads selected scanner plugins and collects their results. Each scan runs in a thread of its own, so an open map keeps answering meanwhile. Keeps successful results when another scanner fails.
