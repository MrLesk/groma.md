---
type: C4 Component
title: Architecture details
status: stable
tags:
  - web
  - authoring
  - personalization
groma:
  id: web-details
  parent: browser-map
  code:
    - scanner: typescript
      file: src/viewers/web/organisms/details.ts
    - scanner: typescript
      file: src/viewers/web/organisms/code-lists.ts
      symbol: codeList
    - scanner: typescript
      file: src/viewers/web/organisms/relationship-card.ts
    - scanner: typescript
      file: src/viewers/web/organisms/relationship-details.ts
      symbol: paintRelationship
    - scanner: typescript
      file: src/viewers/web/organisms/sidebar-section.ts
      symbol: sectionHeading
    - scanner: typescript
      file: src/viewers/web/organisms/color-swatches.ts
    - scanner: typescript
      file: src/viewers/web/organisms/choice-field.ts
    - scanner: typescript
      file: src/viewers/web/organisms/icon-picker.ts
    - scanner: typescript
      file: src/viewers/web/organisms/selection-details.ts
    - scanner: typescript
      file: src/viewers/web/tags/tag-row.ts
      symbol: tagRow
    - scanner: typescript
      file: src/viewers/web/tags/tags-field.ts
    - scanner: typescript
      file: src/viewers/web/organisms/group-details.ts
      symbol: paintGroup
    - scanner: typescript
      file: src/viewers/web/markdown/render-markdown.ts
    - scanner: typescript
      file: src/viewers/web/markdown/context.ts
    - scanner: typescript
      file: src/viewers/web/markdown/details-history.ts
    - scanner: typescript
      file: src/viewers/web/organisms/record-rows.ts
    - scanner: typescript
      file: src/viewers/web/organisms/record-panes.ts
      symbol: createRecordPanes
  color: orange
  icon: document
description: Reads and edits selected elements, groups, and relationships
---

Renders the right-hand details pane for a single element, a multi-element selection, a group, or a relationship. Separates read views from explicit Edit write views, previews color and icon choices live on the map, and opens owned source files at exact lines.

## Derived relationships

| Source | Target | Description | Technology |
| --- | --- | --- | --- |
| [src/viewers/web/markdown/details-history.ts](../../../../../../src/viewers/web/markdown/details-history.ts) | [src/viewers/web/render.ts](../../../../../../src/viewers/web/render.ts) | Invokes supplied callbacks: captureState, getTasks, getWorld, hasUnsavedWrite, isFileReaderOpen, mayLeaveWrite, navigateTarget, restoreState | typescript |
