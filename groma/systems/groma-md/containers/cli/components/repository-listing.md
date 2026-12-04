---
type: C4 Component
title: Repository file selection
status: stable
tags:
  - scanning
groma:
  id: repository-listing
  parent: cli
  code:
    - scanner: typescript
      file: src/repository-listing.ts
      symbol: repositoryListing
    - scanner: typescript
      file: src/scanner/modules/selection.ts
  color: violet
  icon: directory
description: Lists repository files and evaluates scanner include and exclude globs
---

Lists tracked and unignored files through Git and filters them through global and per-scanner include and exclude patterns from config.json for scanner discovery, source coverage, and scan execution.
