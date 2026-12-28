---
type: Groma Project
title: Groma.md
groma:
  profile: architecture
description: Stores software architecture as Markdown in Git and shows it in terminal and browser maps
---

Groma helps developers and coding agents read, curate, and review software architecture. It stores architecture in Git as an Open Knowledge Format (OKF) 0.3 Markdown bundle and renders one shared C4 world in terminal and browser maps. Language scanner plugins supply source evidence, Backlog.md supplies live task tracking, and authors curate boundaries, relationships, flows, groups, tags, themes, colors, and icons.

## Scan scope

This map covers the Groma CLI and local HTTP host, the browser map, the work-source contract and Backlog adapter, the TypeScript packages for all language scanners, and the C#, Go, and Rust native workers. Test suites, build scripts, and examples are excluded in config.json.

Non-TypeScript worker sources for Java, Kotlin, Scala, COBOL, Python, Dart, and Swift sit outside the 8 scanners enabled for self-scan in config.json, so the map includes their TypeScript scanner packages without expanding those internal worker files.
