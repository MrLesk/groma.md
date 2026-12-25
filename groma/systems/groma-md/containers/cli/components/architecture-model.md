---
type: C4 Component
title: Architecture model
status: stable
tags:
  - core
  - personalization
groma:
  id: architecture-model
  parent: cli
  code:
    - scanner: typescript
      file: src/architecture-model.ts
    - scanner: typescript
      file: src/okf-profile.ts
    - scanner: typescript
      file: src/code-reference.ts
      symbol: codeReferencesOf
    - scanner: typescript
      file: src/types.ts
    - scanner: typescript
      file: src/architecture-path.ts
    - scanner: typescript
      file: src/naming.ts
    - scanner: typescript
      file: src/source-index.ts
      symbol: sourceIndex
    - scanner: typescript
      file: src/tags.ts
    - scanner: typescript
      file: src/tag-selection.ts
    - scanner: typescript
      file: src/colors.ts
    - scanner: typescript
      file: src/icons.ts
    - scanner: typescript
      file: src/origin.ts
    - scanner: typescript
      file: src/record-ids.ts
  color: blue
  icon: core
description: Validates C4 elements, OKF metadata, tags, colors, icons, and origins
---

Checks element identity, lifecycle status, C4 containment, OKF tags, named colors, named icons, and element origins including virtual components. Builds the shared architecture model, source-owner index, and tag selection and subsetting rules.
