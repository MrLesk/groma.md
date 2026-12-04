---
type: C4 Component
title: Scanner readiness
status: stable
tags:
  - scanning
  - plugins
groma:
  id: scanner-readiness
  parent: cli
  code:
    - scanner: typescript
      file: src/scanner/modules/readiness.ts
  color: violet
  icon: check
description: Checks that selected scanners have the tools they need before a scan
---

Runs the preparation checks supplied by each selected scanner. Reports missing tools or packages before a scan.
