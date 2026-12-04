---
type: C4 Component
title: TypeScript scanner
status: stable
tags:
  - scanning
groma:
  id: typescript-scanner
  parent: cli
  code:
    - scanner: typescript
      file: plugins/scanners/typescript/src/index.ts
      symbol: scanner
    - scanner: typescript
      file: plugins/scanners/typescript/src/scan.ts
      symbol: scanTypeScriptSource
    - scanner: typescript
      file: plugins/scanners/typescript/src/files.ts
      symbol: typeScriptSources
    - scanner: typescript
      file: plugins/scanners/typescript/src/projects.ts
    - scanner: typescript
      file: plugins/scanners/typescript/src/graph.ts
    - scanner: typescript
      file: plugins/scanners/typescript/src/naming.ts
    - scanner: typescript
      file: plugins/scanners/typescript/src/source-analysis.ts
    - scanner: typescript
      file: plugins/scanners/typescript/src/source-imports.ts
      symbol: resolvedImports
    - scanner: typescript
      file: plugins/scanners/typescript/src/source-usage.ts
      symbol: usedImportSpecifiers
    - scanner: typescript
      file: plugins/scanners/typescript/src/source-symbols.ts
      symbol: exportSymbols
    - scanner: typescript
      file: plugins/scanners/typescript/src/compiler.ts
      symbol: compilerApi
    - scanner: typescript
      file: plugins/scanners/typescript/src/source-operations.ts
      symbol: sourceOperations
    - scanner: typescript
      file: plugins/scanners/typescript/src/http-endpoints.ts
      symbol: httpEndpoints
    - scanner: typescript
      file: plugins/scanners/typescript/src/http-controllers.ts
      symbol: controllerEndpoints
    - scanner: typescript
      file: plugins/scanners/typescript/src/native-checker.ts
    - scanner: typescript
      file: plugins/scanners/typescript/src/structure.ts
      symbol: readCodeStructure
  technology: TypeScript Compiler API
  color: violet
  icon: code
description: Analyses TypeScript projects, operations, outlines, and HTTP endpoints
---

Loads TypeScript projects through their tsconfig files, extracts exported symbols, imports, source outlines, operation token streams for duplicate review, callback wiring, and supported HTTP client and controller endpoints.
