---
type: C4 Component
title: Draft drawing
status: stable
tags:
  - web
  - authoring
groma:
  id: draft-drawing
  parent: browser-map
  code:
    - scanner: typescript
      file: src/viewers/web/drawing/control.ts
    - scanner: typescript
      file: src/viewers/web/drawing/bar.ts
    - scanner: typescript
      file: src/viewers/web/drawing/bar-names.ts
      symbol: bindBarNames
    - scanner: typescript
      file: src/viewers/web/drawing/facts-form.ts
    - scanner: typescript
      file: src/viewers/web/drawing/gestures.ts
    - scanner: typescript
      file: src/viewers/web/drawing/grouping.ts
    - scanner: typescript
      file: src/viewers/web/drawing/hand.ts
    - scanner: typescript
      file: src/viewers/web/drawing/keys.ts
    - scanner: typescript
      file: src/viewers/web/drawing/name-tag.ts
    - scanner: typescript
      file: src/viewers/web/drawing/pane.ts
    - scanner: typescript
      file: src/viewers/web/drawing/pieces.ts
    - scanner: typescript
      file: src/viewers/web/drawing/session.ts
    - scanner: typescript
      file: src/viewers/web/drawing/tools.ts
  color: orange
  icon: blueprint
description: Turns the map into a write view where a person draws a draft
---

Holds the drawing bar and what a person does with it. A new part hangs at the pointer, lands on a surface, gets its name in place and is connected to others. Every step can be undone, and Save stores the drawing as one draft.

## Derived relationships

| Source | Target | Description | Technology |
| --- | --- | --- | --- |
| [src/viewers/web/drawing/bar.ts](../../../../../../src/viewers/web/drawing/bar.ts) | [src/viewers/web/drawing/control.ts](../../../../../../src/viewers/web/drawing/control.ts) | Invokes supplied callbacks: choose, rename | typescript |
| [src/viewers/web/drawing/control.ts](../../../../../../src/viewers/web/drawing/control.ts) | [src/viewers/web/render.ts](../../../../../../src/viewers/web/render.ts) | Invokes supplied callbacks: isPhone, onToggle, selection, show, stored | typescript |

## Relationships

| Source | Target | Description | Technology |
| --- | --- | --- | --- |
| [src/viewers/web/drawing/session.ts](../../../../../../src/viewers/web/drawing/session.ts) | [src/drafts/edit.ts](../../../../../../src/drafts/edit.ts) | Takes the steps of a drawing | Function call |
| [src/viewers/web/drawing/session.ts](../../../../../../src/viewers/web/drawing/session.ts) | [src/sheet/scene.ts](../../../../../../src/sheet/scene.ts) | Lays out the map after every step | Function call |
