---
type: C4 Component
title: Web host
status: stable
tags:
  - web
groma:
  id: web-server
  parent: cli
  code:
    - scanner: typescript
      file: src/viewers/web/server.ts
      symbol: startWebViewer
    - scanner: typescript
      file: src/viewers/web/map-session.ts
      symbol: createWebMapSession
    - scanner: typescript
      file: src/viewers/web/startup/page.ts
      symbol: renderSetupPage
    - scanner: typescript
      file: src/viewers/web/startup/restore.ts
    - scanner: typescript
      file: src/viewers/web/startup/plugins.ts
    - scanner: typescript
      file: src/viewers/web/project-site.ts
    - scanner: typescript
      file: src/viewers/web/workspace/server.ts
      symbol: startWorkspaceViewer
    - scanner: typescript
      file: src/viewers/web/workspace/page.ts
    - scanner: typescript
      file: src/viewers/web/workspace/file.ts
    - scanner: typescript
      file: src/viewers/web/workspace/mount.ts
description: Serves the local browser map and live architecture operations
---

Starts the local HTTP server. Serves project setup, where the plugin step offers scanners and, in its own Tasks section, Backlog.md; asks whether to restore plugins config.json lists that this computer lacks or to open the map read-only; and connects the browser to architecture, scanner, task, and source operations. In a folder whose groma-workspace.json lists several projects, it serves each project under its own address and shows the list of projects at the root address.

## Relationships

| Source | Target | Description | Technology |
| --- | --- | --- | --- |
| [src/viewers/web/map-session.ts](../../../../../../src/viewers/web/map-session.ts) | [src/scanner/session.ts](../../../../../../src/scanner/session.ts) | Runs live scans | Function call |
| [src/viewers/web/map-session.ts](../../../../../../src/viewers/web/map-session.ts) | [src/authoring.ts](../../../../../../src/authoring.ts) | Applies browser edits | Function call |
| [src/viewers/web/map-session.ts](../../../../../../src/viewers/web/map-session.ts) | [plugins/work-sources/backlog/src/index.ts](../../../../../../plugins/work-sources/backlog/src/index.ts) | Reads and watches tasks | Work source plugin |
| [src/viewers/web/map-session.ts](../../../../../../src/viewers/web/map-session.ts) | [src/history/revisions.ts](../../../../../../src/history/revisions.ts) | Loads past revisions | Function call |
| [src/viewers/web/map-session.ts](../../../../../../src/viewers/web/map-session.ts) | [src/viewers/web/sharing/images.ts](../../../../../../src/viewers/web/sharing/images.ts) | Renders cover images | Function call |
| [src/viewers/web/server.ts](../../../../../../src/viewers/web/server.ts) | [src/viewers/web/startup/progress.ts](../../../../../../src/viewers/web/startup/progress.ts) | Reports startup progress | Function call |
