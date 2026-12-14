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
    - scanner: typescript
      file: src/history/file-renames.ts
  color: blue
  icon: history
description: Reads architecture revisions and file renames from Git
---

Loads a selected revision without changing the working files. Supplies confirmed file moves to scans and live task views so each can find the current source path without rewriting task history.

## Relationships

| Source | Target | Description | Technology |
| --- | --- | --- | --- |
| [src/history/revisions.ts](../../../../../../src/history/revisions.ts) | [Git](../../../../../externals/git.md "git") | Reads past revisions | Git CLI |
