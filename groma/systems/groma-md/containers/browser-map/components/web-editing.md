---
type: C4 Component
title: Architecture editing
status: stable
tags:
  - web
  - authoring
  - personalization
groma:
  id: web-editing
  parent: browser-map
  code:
    - scanner: typescript
      file: src/viewers/web/editing/create.ts
      symbol: createDialog
    - scanner: typescript
      file: src/viewers/web/editing/gestures.ts
    - scanner: typescript
      file: src/viewers/web/editing/intent.ts
    - scanner: typescript
      file: src/viewers/web/chrome/add.ts
    - scanner: typescript
      file: src/viewers/web/chrome/relate.ts
    - scanner: typescript
      file: src/viewers/web/organisms/writes.ts
    - scanner: typescript
      file: src/viewers/web/organisms/tip.ts
    - scanner: typescript
      file: src/viewers/web/project/editor.ts
    - scanner: typescript
      file: src/viewers/web/editing/appearance-preview.ts
    - scanner: typescript
      file: src/viewers/web/organisms/commands.ts
    - scanner: typescript
      file: src/viewers/web/organisms/write-view.ts
    - scanner: typescript
      file: src/viewers/web/markdown/editor.ts
    - scanner: typescript
      file: src/viewers/web/markdown/toolbar.ts
    - scanner: typescript
      file: src/viewers/web/markdown/codemirror-setup.ts
    - scanner: typescript
      file: src/viewers/web/markdown/commands.ts
    - scanner: typescript
      file: src/viewers/web/markdown/html-to-markdown.ts
      symbol: htmlToMarkdown
    - scanner: typescript
      file: src/viewers/web/markdown/styles.ts
      symbol: markdownCss
  color: blue
  icon: form
description: Handles browser creation dialogs, map gestures, and shared write views
---

Turns map gestures, the hierarchy Add dialog, project editing, and pane Edit commands into validated architecture write requests. Guards unsaved form input before selection changes and coordinates live appearance previews.

## Relationships

| Source | Target | Description | Technology |
| --- | --- | --- | --- |
| [src/viewers/web/editing/create.ts](../../../../../../src/viewers/web/editing/create.ts) | [src/viewers/web/data.ts](../../../../../../src/viewers/web/data.ts) | Submits browser writes | Function call |
