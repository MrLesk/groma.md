---
type: C4 Component
title: Backlog adapter
status: stable
tags:
  - work
groma:
  id: backlog-adapter
  parent: cli
  code:
    - scanner: typescript
      file: plugins/work-sources/backlog/src/index.ts
      symbol: createBacklogPlugin
  color: red
  icon: board
description: Reads and watches Backlog.md tasks through its CLI
---

Reads tasks through the Backlog CLI. Watches the CLI output and reports task changes without reading Backlog storage files.

## Relationships

| Source | Target | Description | Technology |
| --- | --- | --- | --- |
| [plugins/work-sources/backlog/src/index.ts](../../../../../../plugins/work-sources/backlog/src/index.ts) | [Backlog.md](../../../../../externals/backlog-md.md "backlog-md") | Reads and watches tasks | Backlog CLI and JSON |
