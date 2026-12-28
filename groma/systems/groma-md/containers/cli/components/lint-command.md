---
type: C4 Component
title: Lint command
status: stable
tags:
  - core
  - scanning
groma:
  id: lint-command
  parent: cli
  code:
    - scanner: typescript
      file: src/lint-command.ts
      symbol: registerLintCommand
    - scanner: typescript
      file: src/lint-drift.ts
  color: blue
  icon: check
description: Reports saved architecture drift and possible duplicate logic from scanner evidence
---

Registers groma lint, inspects saved Markdown records for stale or waiting detached relationships without requiring scanners, and checks available scanner evidence for possible duplicate logic. Reports findings and scan failures through the command exit status without changing saved architecture.
