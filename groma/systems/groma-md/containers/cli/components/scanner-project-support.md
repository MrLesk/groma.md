---
type: C4 Component
title: Project scan support
status: stable
tags:
  - scanning
groma:
  id: scanner-project-support
  parent: cli
  code:
    - scanner: typescript
      file: plugins/scanners/projects.ts
      symbol: isUnder
    - scanner: typescript
      file: plugins/scanners/project-scanner.ts
      symbol: projectScanner
    - scanner: typescript
      file: plugins/scanners/observations.ts
    - scanner: typescript
      file: plugins/scanners/typescript-project.ts
    - scanner: typescript
      file: plugins/scanners/entry-points/javascript.ts
      symbol: withJavaScriptEntries
    - scanner: typescript
      file: plugins/scanners/entry-points/source.ts
    - scanner: typescript
      file: plugins/scanners/workspace-packages.ts
    - scanner: typescript
      file: plugins/scanners/worker-process.ts
  color: violet
  icon: blocks
description: Finds source projects, workspace packages, and JavaScript entry points
---

Discovers source project roots, resolves workspace package boundaries, extracts JavaScript-family execution entry points, and assembles repository-relative scanner observations.
