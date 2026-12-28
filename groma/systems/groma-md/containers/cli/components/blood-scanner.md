---
type: C4 Component
title: Blood scanner
status: stable
tags:
  - scanning
  - experimental
groma:
  id: blood-scanner
  parent: cli
  code:
    - scanner: typescript
      file: plugins/scanners/blood/src/index.ts
    - scanner: typescript
      file: plugins/scanners/blood/src/declarations.ts
      symbol: declarations
    - scanner: typescript
      file: plugins/scanners/blood/src/calls.ts
      symbol: callsIn
    - scanner: typescript
      file: plugins/scanners/blood/src/parser.ts
  technology: TypeScript, tree-sitter-blood, WebAssembly
  color: violet
  icon: sandbox
description: Reads Blood source files, declarations, program entries and unresolved calls.
---

The experimental Blood plugin reads selected .blood files with a bundled WebAssembly parser. It uses package manifests to group source files and shows functions and type members in the Code outline.

The plugin reports public main functions and marks calls as unresolved. Groma core owns component placement and architecture relationships.
