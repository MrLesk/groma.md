---
type: Groma Flow
title: Add a published scanner plugin
tags:
  - plugins
  - scanning
groma:
  id: install-a-published-scanner
description: Install and enable a published scanner package in config.json
---

A developer runs groma plugin add with a published scanner package name. Groma resolves a compatible release from the configured npm-compatible registry, downloads and validates the package, and records the selected version and file patterns in config.json for subsequent scans.

## Steps

| From | To | Action |
| --- | --- | --- |
| [Developer](../actors/developer.md "developer") | [Command interface](../systems/groma-md/containers/cli/components/cli-commands.md "cli-commands") | Run groma plugin add with a published scanner package name |
| [Command interface](../systems/groma-md/containers/cli/components/cli-commands.md "cli-commands") | [Plugin packages](../systems/groma-md/containers/cli/components/plugin-packages.md "plugin-packages") | Resolve, download, and enable the requested scanner plugin |
| [Plugin packages](../systems/groma-md/containers/cli/components/plugin-packages.md "plugin-packages") | [Scanner package registry](../externals/scanner-package-registry.md "scanner-package-registry") | Query compatible releases and download the selected package |
