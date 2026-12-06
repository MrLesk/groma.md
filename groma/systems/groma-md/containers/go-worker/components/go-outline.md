---
type: C4 Component
title: Go source outline
status: stable
tags:
  - scanning
groma:
  id: go-outline
  parent: go-worker
  code:
    - scanner: go
      file: plugins/scanners/go/worker/outline.go
  color: violet
  icon: tree
description: Reads Go declarations for the code viewer
---

Reads declarations and members from selected Go source files for the code viewer.
