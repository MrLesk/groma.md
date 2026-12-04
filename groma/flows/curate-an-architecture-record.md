---
type: Groma Flow
title: Curate an architecture record
tags:
  - authoring
  - core
groma:
  id: curate-an-architecture-record
description: Describe an architecture element through groma edit
---

A developer inspects source evidence and chooses an existing architecture record to describe. The developer runs groma edit with an overview. Groma validates the request and writes that record as Markdown; a later read or the open map shows the authored explanation. This scenario changes meaning, not source ownership.

## Steps

| From | To | Action |
| --- | --- | --- |
| [Developer](../actors/developer.md "developer") | [Command interface](../systems/groma-md/containers/cli/components/cli-commands.md "cli-commands") | Submit groma edit for an existing element with its overview |
| [Command interface](../systems/groma-md/containers/cli/components/cli-commands.md "cli-commands") | [Architecture changes](../systems/groma-md/containers/cli/components/architecture-authoring.md "architecture-authoring") | Dispatch the explicit architecture edit |
| [Architecture changes](../systems/groma-md/containers/cli/components/architecture-authoring.md "architecture-authoring") | [Markdown storage](../systems/groma-md/containers/cli/components/markdown-storage.md "markdown-storage") | Write the validated overview to the element record |
