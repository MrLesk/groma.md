---
type: C4 Component
title: COBOL scanner
status: stable
tags:
  - scanning
  - experimental
groma:
  id: cobol-scanner
  parent: cli
  code:
    - scanner: typescript
      file: plugins/scanners/cobol/src/index.ts
  technology: TypeScript, Java, Eclipse COBOL
  color: violet
  icon: sandbox
description: Reads IBM fixed-format source with local data copybooks.
---

The scanner receives Groma’s selected source files and sends their contents to a bundled Eclipse COBOL worker. It returns the file inventory, program declarations, and CALL candidates with original source locations. Local COPY paths belong to scanner settings. Runtime calls remain uncertain, and core retains ownership of architecture boundaries and relationships.
