---
type: Groma Flow
title: Edit architecture in the browser map
description: Approve an element or group edit from the browser map write view
tags:
  - authoring
  - web
  - core
groma:
  id: edit-architecture-in-the-browser-map
---

In the live browser map, a developer opens Edit on an element or group, updates its fields or appearance, and presses Save in the shared approval bar. Browser data posts the request with original field values to the local web host, which checks for concurrent conflicts and writes the updated OKF Markdown record under the project lock.

## Steps

| From | To | Action |
| --- | --- | --- |
| [Developer](../actors/developer.md "developer") | [Architecture editing](../systems/groma-md/containers/browser-map/components/web-editing.md "web-editing") | Open Edit, update fields, and press Save |
| [Architecture editing](../systems/groma-md/containers/browser-map/components/web-editing.md "web-editing") | [Browser data](../systems/groma-md/containers/browser-map/components/browser-data.md "browser-data") | Submit the write input with opening values |
| [Browser data](../systems/groma-md/containers/browser-map/components/browser-data.md "browser-data") | [Web host](../systems/groma-md/containers/cli/components/web-server.md "web-server") | Post the edit request to the local authoring endpoint |
| [Web host](../systems/groma-md/containers/cli/components/web-server.md "web-server") | [Architecture changes](../systems/groma-md/containers/cli/components/architecture-authoring.md "architecture-authoring") | Check field conflicts and validate the change |
| [Architecture changes](../systems/groma-md/containers/cli/components/architecture-authoring.md "architecture-authoring") | [Markdown storage](../systems/groma-md/containers/cli/components/markdown-storage.md "markdown-storage") | Write the updated Markdown record under the project lock |
