---
type: C4 Component
title: Java scanner
status: stable
tags:
  - scanning
groma:
  id: java-scanner
  parent: cli
  code:
    - scanner: typescript
      file: plugins/scanners/java/src/index.ts
      symbol: scanJavaProjects
    - scanner: typescript
      file: plugins/scanners/java/src/adapter.ts
    - scanner: typescript
      file: plugins/scanners/java/src/process.ts
    - scanner: typescript
      file: plugins/scanners/java/src/java-input.ts
    - scanner: typescript
      file: plugins/scanners/java/src/maven.ts
    - scanner: typescript
      file: plugins/scanners/java/src/gradle.ts
    - scanner: typescript
      file: plugins/scanners/java/src/missing-types.ts
      symbol: summarizeMissingTypes
    - scanner: typescript
      file: plugins/scanners/java/src/worker.ts
  color: violet
  icon: code
description: Starts the bundled Java worker and returns its scan results
---

Reads supported Maven and Gradle source declarations and prepares the project input. Starts the bundled Java worker and returns its source analysis and outlines.
