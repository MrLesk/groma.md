---
type: Groma Flow
title: Review architecture history
tags:
  - history
  - web
groma:
  id: review-architecture-history
description: Open an earlier Git revision in the live browser map
---

A developer opens the revision selector in the live browser map and selects a compatible Git revision. The browser requests the revision through the local host, which reads the selected repository snapshot through Git. Groma loads the architecture from a temporary snapshot and returns it for display without replacing working files. Returning to Live restores the current map.

## Steps

| From | To | Action |
| --- | --- | --- |
| [Developer](../actors/developer.md "developer") | [Revision selector](../systems/groma-md/containers/browser-map/components/revision-selector.md "revision-selector") | Select a compatible architecture revision |
| [Revision selector](../systems/groma-md/containers/browser-map/components/revision-selector.md "revision-selector") | [Browser data](../systems/groma-md/containers/browser-map/components/browser-data.md "browser-data") | Request the selected revision |
| [Browser data](../systems/groma-md/containers/browser-map/components/browser-data.md "browser-data") | [Web host](../systems/groma-md/containers/cli/components/web-server.md "web-server") | Request the architecture payload for that revision |
| [Web host](../systems/groma-md/containers/cli/components/web-server.md "web-server") | [Revision history](../systems/groma-md/containers/cli/components/history-revisions.md "history-revisions") | Load the selected repository snapshot |
| [Revision history](../systems/groma-md/containers/cli/components/history-revisions.md "history-revisions") | [Git](../externals/git.md "git") | Read the selected commit as an archive for Groma to load |
