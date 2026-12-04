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
  color: orange
  icon: document
description: Reads and edits selected elements, groups, and relationships
---

Renders the right-hand details pane for a single element, a multi-element selection, a group, or a relationship. Separates read views from explicit Edit write views, previews color and icon choices live on the map, and opens owned source files at exact lines.
