---
type: C4 Component
title: Architecture view model
status: stable
tags:
  - core
  - map
groma:
  id: architecture-view-model
  parent: cli
  code:
    - scanner: typescript
      file: src/core.ts
      symbol: loadAnnotatedArchitecture
    - scanner: typescript
      file: src/plain-world.ts
    - scanner: typescript
      file: src/element-order.ts
      symbol: compareSemanticElements
    - scanner: typescript
      file: src/source-coverage.ts
      symbol: missingOwnerReason
    - scanner: typescript
      file: src/supergraph.ts
    - scanner: typescript
      file: src/supergraph-id.ts
    - scanner: typescript
      file: src/supergraph-links.ts
    - scanner: typescript
      file: src/supergraph-flows.ts
    - scanner: typescript
      file: src/annotate.ts
    - scanner: typescript
      file: src/supergraph-authoring.ts
      symbol: loadSuperprojectAuthoringContext
    - scanner: typescript
      file: src/supergraph-row-blockers.ts
    - scanner: typescript
      file: src/plain-overview.ts
    - scanner: typescript
      file: src/element-children.ts
      symbol: withDirectChildren
    - scanner: typescript
      file: src/system-mappings.ts
  color: blue
  icon: eye
description: Prepares element details and display order for the viewers
---

Prepares element details, file sizes, and relationships for the viewers. Supplies the plain text view and shared display order.
