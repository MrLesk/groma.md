---
type: C4 Component
title: Draft panel
status: stable
tags:
  - web
  - authoring
groma:
  id: draft-panel
  parent: browser-map
  code:
    - scanner: typescript
      file: src/viewers/web/draft/focus.ts
      symbol: draftFocus
    - scanner: typescript
      file: src/viewers/web/draft/list.ts
    - scanner: typescript
      file: src/viewers/web/draft/miniature.ts
    - scanner: typescript
      file: src/viewers/web/draft/pane.ts
    - scanner: typescript
      file: src/viewers/web/draft/parts-tree.ts
    - scanner: typescript
      file: src/viewers/web/draft/tree.ts
  color: orange
  icon: blueprint
description: Lists drafts, shows an open one as a tree of its parts and approves it
---

Lists the drafts of the project beside the tags. An open draft shows its outcome, its state and its parts by place, and everything else on the map steps back. A person approves exactly the plan that the panel shows.
