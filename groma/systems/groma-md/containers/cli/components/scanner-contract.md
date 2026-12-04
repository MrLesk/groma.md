---
type: C4 Component
title: Scanner contract
status: stable
tags:
  - scanning
  - plugins
groma:
  id: scanner-contract
  parent: cli
  code:
    - scanner: typescript
      file: packages/scanner/src/index.ts
    - scanner: typescript
      file: packages/scanner/src/discovery.ts
    - scanner: typescript
      file: packages/scanner/src/http.ts
    - scanner: typescript
      file: packages/scanner/src/values.ts
  color: violet
  icon: contract
description: Defines the data contract every scanner plugin must satisfy
---

Defines source, operation, and discovery data for scanner plugins. Checks these data at the plugin boundary.
