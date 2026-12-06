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
  color: blue
  icon: check
description: Reports possible duplicate logic from current scanner evidence
---

Registers groma lint and checks current scanner evidence for possible duplicate logic. Reports findings and scan failures through the command exit status without changing saved architecture.
