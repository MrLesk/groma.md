<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/assets/lockup-dark.svg">
    <source media="(prefers-color-scheme: light)" srcset=".github/assets/lockup.svg">
    <img src=".github/assets/lockup.svg" alt="groma.md" width="300">
  </picture>
</p>

<p align="center">
  <strong>Your architecture, alive.</strong><br>
  A live C4 map of your repository, stored as OKF Markdown in Git.
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/groma.md"><img src="https://img.shields.io/npm/v/groma.md?color=1D9E75&label=npm" alt="npm version"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-1D9E75" alt="MIT license"></a>
  <a href="https://groma.md"><img src="https://img.shields.io/badge/docs-groma.md-1D9E75" alt="Documentation"></a>
</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" type="image/avif" srcset=".github/assets/web-dark.avif">
    <source media="(prefers-color-scheme: dark)" type="image/webp" srcset=".github/assets/web-dark.webp">
    <source media="(prefers-color-scheme: dark)" type="image/gif" srcset=".github/assets/web-dark.gif">
    <source media="(prefers-color-scheme: light)" type="image/avif" srcset=".github/assets/web-light.avif">
    <source media="(prefers-color-scheme: light)" type="image/webp" srcset=".github/assets/web-light.webp">
    <source media="(prefers-color-scheme: light)" type="image/gif" srcset=".github/assets/web-light.gif">
    <img src=".github/assets/web-light.gif" alt="groma.md's browser map stepping through project setup, then opening the hierarchy and selecting Scan lifecycle" width="100%">
  </picture>
</p>

<p align="center">
  <a href="https://mrlesk.github.io/groma.md/architecture/auto/"><img src=".github/assets/explore-live-map.svg" alt="Explore the live map" width="232" height="48"></a>
</p>

groma.md scans your code into a first [C4](https://c4model.com) architecture map. You can curate it into the architecture you would explain to a new teammate, either yourself or with your coding agent. The map stays open while you work. Save a file and the map updates. Work on a [Backlog.md](https://github.com/MrLesk/Backlog.md) task and it appears pinned to the components it touches. Everything is plain Markdown in your repository, so architecture changes are reviewed in the same pull request as the code.

Want automatic architecture diffs on your PRs? **[Add them to your repository.](https://github.com/MrLesk/groma.md-action/pull/4)**

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/assets/workflow-dark.png">
    <source media="(prefers-color-scheme: light)" srcset=".github/assets/workflow-light.png">
    <img src=".github/assets/workflow-light.png" alt="groma.md scans your repository with a deterministic scan into a first map, a starting point. You or your coding agent curate it: name, merge and connect components into your architecture, stored as C4 Markdown in Git. The map stays live as your code changes, and later scans keep your curation." width="100%">
  </picture>
</p>

> [!NOTE]
> groma.md is free, MIT-licensed, and runs locally with no account or backend. Scans run offline once the scanners are installed, use deterministic code analysis, and call no AI service. **You can use groma.md entirely without AI.**

## Get started

Three steps. Scan your code, then review and curate the map yourself or with your coding agent.

### 1. Install

```sh
npm i -g groma.md backlog.md
```

Backlog.md provides the tasks shown on the map; groma.md works without it. To run without Node.js, download the [standalone executable](https://github.com/MrLesk/groma.md/releases/latest) for your platform. macOS requires Apple Silicon.

### 2. Scan

```sh
cd your-repo
groma web     # scans and opens the browser map on http://127.0.0.1:4747
```

`groma web` scans your repository automatically at startup and serves the map. Started from an interactive terminal, it opens the map in your default browser; `--no-open` keeps the browser closed. Agents and scripts that run commands without a terminal get only the printed address; automation that runs `groma web` inside a terminal should pass `--no-open`. On a new project, it first walks you through project setup and scanner selection in your browser.

### 3. Review and curate

The first scan gives you a starting map from what the scanners can detect. To turn it into your architecture, click **Copy prompt** on the map's first-scan notice and paste it into your coding agent:

```text
Curate this repository's architecture with Groma. Run groma agent-instructions and follow its curation workflow. Describe the architecture as it exists today; do not change application code.
```

You can also curate the map yourself with groma.md's commands (`groma instructions` and `--help`). Setup registers groma.md in your `AGENTS.md` or `CLAUDE.md`, so your agent knows where to start. Keep the map open while you work: changes appear live, and later scans keep your curation.

## Work with your agent

Agents use the same CLI as people. `groma agent-instructions` prints an index of task-focused agent guides, and every command explains itself through `--help`. Any file resolves to the architecture that owns it, so an agent can start from the code it just changed:

```sh
groma view src/orders.ts    # the owner of this file and its relationships
```

[Agent guides](docs/agent-instructions/index.md)

## What you get

- <img src=".github/assets/features/browser-map.svg" width="20" height="20" alt=""> **A browser map you can walk.** Zoom from systems to containers to components, assign colors and 3D icons to elements and groups, and focus by OKF tags. Select anything to read what it does and open the source behind it. [Browser guide](docs/viewers/web/index.md)
- <img src=".github/assets/features/live-updates.svg" width="20" height="20" alt=""> **Live updates.** Saving code refreshes source evidence and detected relationships; new files become new components.
- <img src=".github/assets/features/relationships.svg" width="20" height="20" alt=""> **Relationships and flows.** Describe how components interact, then chain relationships into named flows readers can step through. [Relationships and flows](docs/component-markdown.md)
- <img src=".github/assets/features/drafts.svg" width="20" height="20" alt=""> **Drafts and virtual components.** Sketch systems, containers, and components before they exist, or add virtual components for responsibilities outside source code. Drafts appear dashed beside real elements until a scan matches their code and you accept them. [Draft lifecycle](docs/product-model.md#drafts)
- <img src=".github/assets/features/work.svg" width="20" height="20" alt=""> **See work across the architecture.** Backlog.md tasks pin where people and agents are working; select one to highlight the components it touches and inspect its changes without leaving the map. [Task links](docs/agent-instructions/backlog.md)
- <img src=".github/assets/features/history.svg" width="20" height="20" alt=""> **Explore history and compare commits.** Open any earlier revision with its source, or compare two commits (or uncommitted changes) on the map to see added, modified, and removed components and relationships.
- <img src=".github/assets/features/publish.svg" width="20" height="20" alt=""> **Publish a static site.** `groma export ./site` exports a standalone, read-only map of your working tree, a commit, a commit comparison, or a tag-filtered subset that you can host anywhere. [Static publication](docs/viewers/web/index.md#static-publication)

## Plain Markdown, C4, OKF

The architecture lives in a `groma/` folder as an [Open Knowledge Format 0.2](https://github.com/GoogleCloudPlatform/open-knowledge-format/blob/main/SPEC.md) bundle: one Markdown document per element (with its relationships), plus records for groups, flows, and drafts. C4 gives the structure, OKF keeps it portable, and the documents stay readable without groma.md. [Architecture Markdown contract](docs/component-markdown.md)

## Languages

| Language or framework | Status |
| --- | --- |
| [TypeScript](docs/scanners/typescript/index.md) | ✅ Available |
| [JavaScript](docs/scanners/javascript/index.md) | ✅ Available |
| [Angular](docs/scanners/angular/index.md) | ✅ Available |
| [React](docs/scanners/react/index.md) | ✅ Available |
| [Vue](docs/scanners/vue/index.md) | ✅ Available |
| [C#/.NET](docs/scanners/dotnet-csharp/index.md) | ✅ Available |
| [Go](docs/scanners/go/index.md) | ✅ Available |
| [Java (Maven, Gradle)](docs/scanners/java/index.md) | ✅ Available |
| [Python](docs/scanners/python/index.md) | ✅ Available |
| [Rust](docs/scanners/rust/index.md) | ✅ Available |
| [PHP](docs/scanners/php/index.md) | ✅ Available |
| [Swift](docs/scanners/swift/index.md) | ✅ Available |
| [C](docs/scanners/c/index.md) | 🧪 Experimental |
| [C++](docs/scanners/cpp/index.md) | 🧪 Experimental |
| [Kotlin](docs/scanners/kotlin/index.md) | 🧪 Experimental |
| [Ruby / Rails](docs/scanners/ruby/index.md) | 🧪 Experimental |
| [Elixir / Phoenix / Ash](docs/scanners/elixir/index.md) | 🧪 Experimental |
| [Scala 3](docs/scanners/scala/index.md) | 🧪 Experimental |
| [Dart (Flutter and Serverpod source)](docs/scanners/dart/index.md) | 🧪 Experimental |
| [R](docs/scanners/r/index.md) | 🧪 Experimental |
| [Ada](docs/scanners/ada/index.md) | 🧪 Experimental |
| [Mojo](docs/scanners/mojo/index.md) | 🧪 Experimental |
| [MQL5](docs/scanners/mql5/index.md) | 🧪 Experimental |
| [COBOL (IBM fixed format)](docs/scanners/cobol/index.md) | 🧪 Experimental |
| [Assembly (NASM x86-64, Linux ELF64)](docs/scanners/nasm/index.md) | 🧪 Experimental |
| Your favorite language or framework | [Submit an issue with your request](https://github.com/MrLesk/Groma.md/issues) |

More languages arrive as [scanner plugins](docs/scanners/creating-a-plugin.md); add your own with `groma plugin add`. Each scanner's page describes what it reads. See [which relationships groma.md detects](docs/relationship-inference.md#current-inference-rule).

## FAQ

> ### Why can't I just ask my agent to draw an architecture diagram?

You can, and the diagram will be right on the day it is drawn. After that it is a static picture: it falls behind with every commit, and asking again gives you a new drawing that you cannot compare with the old one.

groma.md keeps the architecture live. Your agent's curation is saved as Markdown in your repository, and the map follows the code from there: saving a file updates it, later scans keep what your agent wrote, and you can compare any two commits, or your uncommitted changes, to see how the architecture changed.

> ### Does groma.md send my code anywhere?

No. groma.md runs on your machine and needs no account. It reads your repository, writes Markdown into it, and serves the map on localhost. It calls no AI service. You can curate the map yourself; if you use a coding agent, check how that agent handles your code. groma.md's only network requests look up and download the scanner packages you install.

> ### Won't the next scan overwrite what my agent wrote?

No. Once a document exists, scans refresh only its code references: the symbols in the files it owns. Names, descriptions, groups, the files your agent combined, and the relationships it added stay as written. New files arrive as new components for your agent to place.

> ### Can I see architecture changes in pull requests?

Yes. The architecture is Markdown in the same repository, so its changes are part of the pull request. On public repositories, the groma.md GitHub Action comments on pull requests with change counts and a link to an interactive before-and-after map. [See it on a pull request](https://github.com/MrLesk/groma.md-action/pull/4) or [add it to your repository](https://github.com/MrLesk/groma.md-action#add-pr-comparisons).

> ### What happens if I stop using groma.md?

Nothing breaks. The architecture stays in your repository as ordinary Markdown in the Open Knowledge Format: one document per element, linked to each other, readable on GitHub or in any editor. To remove groma.md, delete the `groma/` folder and the block between `<!-- groma:start -->` and `<!-- groma:end -->` in your AGENTS.md or CLAUDE.md.

> ### Which languages does it support?

Each language or framework runs through a scanner plugin; see [Languages](#languages) for the current list. For another language, [write a scanner plugin](docs/scanners/creating-a-plugin.md) or [request one](https://github.com/MrLesk/Groma.md/issues).

## Documentation and contributing

- [Documentation index](docs/index.md)
- [Product model](docs/product-model.md)
- [Contributing guide](CONTRIBUTING.md)
- [groma.md manifesto](MANIFESTO.md)
- [What is a groma?](docs/what-is-a-groma.md)

## License

groma.md is free and open source under the [MIT license](LICENSE).
