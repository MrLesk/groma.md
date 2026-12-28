---
type: C4 Component
title: Tag focus
status: stable
tags:
  - web
  - map
  - personalization
groma:
  id: tag-focus
  parent: browser-map
  code:
    - scanner: typescript
      file: src/viewers/web/tags/tag-focus.ts
    - scanner: typescript
      file: src/viewers/web/tags/tag-list.ts
  color: pink
  icon: tag
description: Focuses and excludes OKF tags on the browser map
---

Provides the Tags bar and searchable tag list beside the view switch. Previews and toggles focused or excluded tags with any or all matching, updates the shareable URL, and dims non-matching architecture across the map, hierarchy, flows, and task pins.
