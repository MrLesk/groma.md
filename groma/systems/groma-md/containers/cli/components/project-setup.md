---
type: C4 Component
title: Project setup
status: stable
tags:
  - core
  - plugins
groma:
  id: project-setup
  parent: cli
  code:
    - scanner: typescript
      file: src/initialize.ts
    - scanner: typescript
      file: src/init-command.ts
    - scanner: typescript
      file: src/init-command-ui.ts
    - scanner: typescript
      file: src/project-profile.ts
    - scanner: typescript
      file: src/project-markdown.ts
    - scanner: typescript
      file: src/project-discovery.ts
    - scanner: typescript
      file: src/project-state.ts
  color: blue
  icon: wand
description: Creates project records and guides first-time scanner selection
---

Creates the project records. Checks the project tools and guides the user through scanner selection.

## Derived relationships

| Source | Target | Description | Technology |
| --- | --- | --- | --- |
| [src/init-command.ts](../../../../../../src/init-command.ts) | [src/cli.ts](../../../../../../src/cli.ts) | Invokes supplied callback: openWeb | typescript |
