---
type: C4 Actor
title: Developer
status: stable
tags:
  - authoring
  - web
  - terminal
groma:
  id: developer
  color: blue
  icon: developer
description: A person who inspects, scans and curates a project architecture
---

Inspects and maintains the architecture of a software project. Runs scans and architecture commands, reviews source evidence and task changes, and uses the terminal or browser map to understand and curate the system.

## Relationships

| Source | Target | Description | Technology |
| --- | --- | --- | --- |
| [Developer](developer.md "developer") | [Command interface](../systems/groma-md/containers/cli/components/cli-commands.md "cli-commands") | Runs Groma commands | Groma CLI |
| [Developer](developer.md "developer") | [Task changes panel](../systems/groma-md/containers/browser-map/components/task-diff-panel.md "task-diff-panel") | Reviews task changes | Browser UI |
| [Developer](developer.md "developer") | [Revision selector](../systems/groma-md/containers/browser-map/components/revision-selector.md "revision-selector") | Browses past revisions | Browser UI |
| [Developer](developer.md "developer") | [Architecture editing](../systems/groma-md/containers/browser-map/components/web-editing.md "web-editing") | Edits architecture on the map | Browser UI |
| [Developer](developer.md "developer") | [Draft drawing](../systems/groma-md/containers/browser-map/components/draft-drawing.md "draft-drawing") | Draws drafts on the map | Browser UI |
