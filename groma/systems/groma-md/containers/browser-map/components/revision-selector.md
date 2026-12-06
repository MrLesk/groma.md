---
type: C4 Component
title: Revision selector
status: stable
tags:
  - web
  - history
groma:
  id: revision-selector
  parent: browser-map
  code:
    - scanner: typescript
      file: src/viewers/web/revision/control.ts
      symbol: createRevisionControl
    - scanner: typescript
      file: src/viewers/web/revision/view.ts
  color: blue
  icon: history
description: Lists Git architecture revisions and opens a snapshot
---

Lists available Git revisions and opens the selected architecture snapshot.

## Relationships

| Source | Target | Description | Technology |
| --- | --- | --- | --- |
| [src/viewers/web/revision/control.ts](../../../../../../src/viewers/web/revision/control.ts) | [src/viewers/web/data.ts](../../../../../../src/viewers/web/data.ts) | Loads past revisions | Function call |
