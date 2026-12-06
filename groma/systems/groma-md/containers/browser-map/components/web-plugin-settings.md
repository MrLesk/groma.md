---
type: C4 Component
title: Plugin settings panel
status: stable
tags:
  - web
  - plugins
groma:
  id: web-plugin-settings
  parent: browser-map
  code:
    - scanner: typescript
      file: src/viewers/web/scanners/name.ts
      symbol: scannerName
    - scanner: typescript
      file: src/viewers/web/settings/plugins.ts
  color: pink
  icon: plugin
description: Browser panel for project plugin installation, updates and readiness
---

Lists the plugins of the project by kind inside Settings: the scanner groups with their detection evidence, then the selected work source. Shows state, offered updates and error details, and lets the user add, install, restore, update, remove or retry a plugin through the live data source.
