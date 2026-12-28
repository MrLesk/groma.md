---
type: C4 Component
title: Shared controls
status: stable
tags:
  - web
groma:
  id: shared-controls
  parent: browser-map
  code:
    - scanner: typescript
      file: src/viewers/web/atoms/button.ts
      symbol: chromeButton
    - scanner: typescript
      file: src/viewers/web/atoms/chrome.ts
      symbol: chromeCss
    - scanner: typescript
      file: src/viewers/web/atoms/escape.ts
      symbol: escaped
    - scanner: typescript
      file: src/viewers/web/atoms/floating-bar.ts
      symbol: floatingBarCss
    - scanner: typescript
      file: src/viewers/web/atoms/marks.ts
      symbol: MARKS
    - scanner: typescript
      file: src/viewers/web/atoms/popover.ts
    - scanner: typescript
      file: src/viewers/web/atoms/settings-dialog.ts
    - scanner: typescript
      file: src/viewers/web/atoms/text.ts
    - scanner: typescript
      file: src/viewers/web/icons/glyph-element.ts
    - scanner: typescript
      file: src/viewers/web/atoms/write-form.ts
    - scanner: typescript
      file: src/viewers/web/atoms/fact-row.ts
    - scanner: typescript
      file: src/viewers/web/atoms/kind-marks.ts
  color: orange
  icon: blocks
description: Shared buttons, dialogs, menus and text styles for browser panels
---

Supplies the buttons, dialogs, menus, and text styles used by the browser panels.

## Derived relationships

| Source | Target | Description | Technology |
| --- | --- | --- | --- |
| [src/viewers/web/atoms/settings-dialog.ts](../../../../../../src/viewers/web/atoms/settings-dialog.ts) | [src/viewers/web/review/control.ts](../../../../../../src/viewers/web/review/control.ts) | Invokes supplied callback: onClose | typescript |
