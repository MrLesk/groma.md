---
type: C4 Component
title: Terminal session
status: stable
tags:
  - terminal
  - map
groma:
  id: tui-session
  parent: cli
  code:
    - scanner: typescript
      file: src/view-host.ts
    - scanner: typescript
      file: src/viewers/tui/terminal-viewer.ts
    - scanner: typescript
      file: src/viewers/tui/model.ts
      symbol: TerminalViewModel
  color: yellow
  icon: terminal
description: Runs the terminal viewer and connects it to live architecture updates
---

Starts the terminal renderer and connects it to architecture, scanner, and task updates. Loads source details and selected Git revisions.

## Relationships

| Source | Target | Description | Technology |
| --- | --- | --- | --- |
| [src/view-host.ts](../../../../../../src/view-host.ts) | [plugins/work-sources/backlog/src/index.ts](../../../../../../plugins/work-sources/backlog/src/index.ts) | Reads and watches tasks | Work source plugin |
| [src/view-host.ts](../../../../../../src/view-host.ts) | [src/scanner/session.ts](../../../../../../src/scanner/session.ts) | Runs live scans | Function call |
| [src/view-host.ts](../../../../../../src/view-host.ts) | [src/history/revisions.ts](../../../../../../src/history/revisions.ts) | Loads past revisions | Function call |
| [src/view-host.ts](../../../../../../src/view-host.ts) | [src/sheet/drafts/lay.ts](../../../../../../src/sheet/drafts/lay.ts) | Lays out the map | Function call |
