---
type: C4 Component
title: Operation body analysis
status: stable
tags:
  - scanning
groma:
  id: scanner-operation-tokens
  parent: cli
  code:
    - scanner: typescript
      file: plugins/scanners/typescript-operations.ts
      symbol: typeScriptOperations
  color: violet
  icon: code
description: Tokenises TypeScript operation bodies for duplication comparison
---

Converts operation bodies into comparable tokens for TypeScript-based scanners. Keeps source structure available for duplication analysis.
