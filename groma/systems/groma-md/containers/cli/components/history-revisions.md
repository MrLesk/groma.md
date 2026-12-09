---
type: C4 Component
title: Revision history
status: stable
tags:
  - core
  - history
groma:
  id: history-revisions
  parent: cli
  code:
    - scanner: typescript
      file: src/history/revisions.ts
    - scanner: typescript
      file: src/history/comparison.ts
    - scanner: typescript
      file: src/history/snapshots.ts
    - scanner: typescript
      file: src/history/supergraph-history.ts
  color: blue
  icon: history
description: Loads Git snapshots of architecture without changing working files
---

Reads architecture revisions from Git. Loads the selected revision for a viewer without changing the working files.

## Relationships

| Source | Target | Description | Technology |
| --- | --- | --- | --- |
| [src/history/revisions.ts](../../../../../../src/history/revisions.ts) | [Git](../../../../../externals/git.md "git") | Reads past revisions | Git CLI |
