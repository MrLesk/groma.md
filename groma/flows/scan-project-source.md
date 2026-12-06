---
type: Groma Flow
title: Scan project source
tags:
  - scanning
  - core
groma:
  id: scan-project-source
description: Run configured scanners and reconcile source ownership
---

A developer runs groma scan for a project with configured scanners. Groma collects source evidence, reconciles successful results with existing ownership, and writes the updated architecture records. The command reports the scan result; the records can then be inspected and curated.

## Steps

| From | To | Action |
| --- | --- | --- |
| [Developer](../actors/developer.md "developer") | [Command interface](../systems/groma-md/containers/cli/components/cli-commands.md "cli-commands") | Run groma scan |
| [Command interface](../systems/groma-md/containers/cli/components/cli-commands.md "cli-commands") | [Scan results](../systems/groma-md/containers/cli/components/scan-reconciliation.md "scan-reconciliation") | Start the requested source scan |
| [Scan results](../systems/groma-md/containers/cli/components/scan-reconciliation.md "scan-reconciliation") | [Scanner execution](../systems/groma-md/containers/cli/components/scanner-registry.md "scanner-registry") | Collect evidence from the configured scanners |
| [Scan results](../systems/groma-md/containers/cli/components/scan-reconciliation.md "scan-reconciliation") | [Markdown storage](../systems/groma-md/containers/cli/components/markdown-storage.md "markdown-storage") | After successful analysis, write reconciled source ownership and architecture records |
