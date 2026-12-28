---
type: C4 Component
title: JVM worker runner
status: stable
tags:
  - scanning
groma:
  id: jvm-worker
  parent: cli
  code:
    - scanner: typescript
      file: plugins/scanners/jvm-worker.ts
  technology: TypeScript, Java
  color: violet
  icon: worker
description: Runs bundled JVM scanner workers through a packaged Java runtime
---

Locates the bundled platform Java runtime and worker JAR for JVM-backed scanners, exchanges JSON requests over child-process standard input and output, and enforces bounded worker execution.
