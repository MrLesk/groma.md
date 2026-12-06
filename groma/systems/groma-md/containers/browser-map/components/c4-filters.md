---
type: C4 Component
title: C4 visibility filters
status: stable
tags:
  - web
  - map
  - personalization
groma:
  id: c4-filters
  parent: browser-map
  code:
    - scanner: typescript
      file: src/viewers/web/chrome/c4-filter.ts
  color: orange
  icon: funnel
description: Toggles actors, systems, containers, components, and relationships
---

Owns the floating C4 element and relationship visibility bar. Restores saved choices from URL parameters and localStorage and applies them across projected scenes without changing layout or stored architecture.
