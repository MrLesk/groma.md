---
type: C4 Component
title: Swift scanner
status: stable
tags:
  - scanning
groma:
  id: swift-scanner
  parent: cli
  code:
    - scanner: typescript
      file: plugins/scanners/swift/src/index.ts
  color: violet
  icon: code
description: Starts the Swift worker and converts its result into scan evidence
---

Selects Swift source files and starts the bundled SwiftSyntax worker. Converts its declarations and operation evidence into scan results and source outlines.
