---
type: C4 Component
title: Drafts
status: stable
tags:
  - core
  - authoring
groma:
  id: drafts
  parent: cli
  code:
    - scanner: typescript
      file: src/drafts/accept.ts
    - scanner: typescript
      file: src/drafts/graph.ts
      symbol: withPlannedParts
    - scanner: typescript
      file: src/drafts/marks.ts
    - scanner: typescript
      file: src/drafts/names.ts
    - scanner: typescript
      file: src/drafts/new-parts.ts
    - scanner: typescript
      file: src/drafts/old-records.ts
    - scanner: typescript
      file: src/drafts/page.ts
    - scanner: typescript
      file: src/drafts/part-ids.ts
    - scanner: typescript
      file: src/drafts/progress.ts
    - scanner: typescript
      file: src/drafts/resolve.ts
    - scanner: typescript
      file: src/drafts/store.ts
    - scanner: typescript
      file: src/drafts/stored-drafts.ts
    - scanner: typescript
      file: src/drafts/take-code.ts
    - scanner: typescript
      file: src/drafts/upgrade.ts
    - scanner: typescript
      file: src/drafts/write-page.ts
      symbol: draftPageText
    - scanner: typescript
      file: src/supergraph-drafts.ts
    - scanner: typescript
      file: src/drafts/upgrade-superproject.ts
    - scanner: typescript
      file: src/drafts/edit.ts
    - scanner: typescript
      file: src/drafts/drawn.ts
  color: blue
  icon: blueprint
description: Reads, stores, approves and builds plans written as one page each
---

Reads a draft page, finds the parts it names, and says which lines are wrong. Stores the page in one form, keeps its approval while the plan stays the same, and puts what it plans on the map.

Accepting a planned part writes its record, moves the found code into it, and marks its line as built. Drafts of groma 1.0.0 become pages when they are loaded.

## Relationships

| Source | Target | Description | Technology |
| --- | --- | --- | --- |
| [src/drafts/store.ts](../../../../../../src/drafts/store.ts) | [src/markdown-emitter.ts](../../../../../../src/markdown-emitter.ts) | Writes draft pages | Function call |
