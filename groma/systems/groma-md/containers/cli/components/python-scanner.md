---
type: C4 Component
title: Python scanner
status: stable
tags:
  - scanning
groma:
  id: python-scanner
  parent: cli
  code:
    - scanner: typescript
      file: plugins/scanners/python/src/index.ts
    - scanner: typescript
      file: plugins/scanners/python/worker/runtime.ts
    - scanner: typescript
      file: plugins/scanners/python/worker/modules.ts
      symbol: workerModules
  technology: TypeScript, Python, Pyodide
  color: violet
  icon: code
description: Analyses Python projects in a bundled Pyodide worker thread
---

Selects Python source files and project manifests, runs AST analysis in a worker thread using the bundled Pyodide runtime, and returns declarations, source outlines, execution entry points, and HTTP client and route evidence.
