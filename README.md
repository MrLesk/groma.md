<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/assets/lockup-dark.svg">
    <source media="(prefers-color-scheme: light)" srcset=".github/assets/lockup.svg">
    <img src=".github/assets/lockup.svg" alt="groma.md 1.0" width="330">
  </picture>
</p>

<p align="center">
  <strong>Your architecture, alive.</strong><br>
  A live C4 map of your repository or multi-repo workspace, stored as OKF 0.2 Markdown in Git.
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/groma.md"><img src="https://img.shields.io/npm/v/groma.md?color=1D9E75&label=npm" alt="npm version"></a>
  <a href="https://www.npmjs.com/package/groma.md"><img src="https://img.shields.io/npm/dm/groma.md?color=1D9E75&label=downloads" alt="npm downloads"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-1D9E75" alt="MIT license"></a>
  <a href="https://github.com/MrLesk/groma.md/stargazers"><img src="https://img.shields.io/github/stars/MrLesk/groma.md?color=1D9E75&label=stars" alt="GitHub stars"></a>
  <a href="https://groma.md"><img src="https://img.shields.io/badge/docs-groma.md-1D9E75" alt="Documentation"></a>
</p>

<p align="center">
  <code>npm i -g groma.md</code>
</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" type="image/webp" srcset=".github/assets/web-dark.webp">
    <source media="(prefers-color-scheme: dark)" type="image/gif" srcset=".github/assets/web-dark.gif">
    <source media="(prefers-color-scheme: light)" type="image/webp" srcset=".github/assets/web-light.webp">
    <source media="(prefers-color-scheme: light)" type="image/gif" srcset=".github/assets/web-light.gif">
    <img src=".github/assets/web-light.gif" alt="groma.md 1.0 walking through a multi-repo Orbit Cloud supergraph: Isometric C4 overview, exploded 3D Layers, 2D schematic, stepping through a cross-repo checkout flow, and inspecting a live Backlog.md task pin" width="100%">
  </picture>
</p>

<p align="center">
  <a href="https://mrlesk.github.io/groma.md/architecture/auto/"><img src=".github/assets/explore-live-map.svg" alt="Explore Groma 1.0 live" width="256" height="48"></a>
</p>

<p align="center">
  <a href="https://github.com/MrLesk/groma.md-action/pull/4">See automatic PR architecture diffs</a> &middot;
  <a href="https://github.com/MrLesk/Backlog.md">Companion task studio: Backlog.md 2.0</a>
</p>

groma.md scans your code into a first [C4](https://c4model.com) architecture map. Curate it into the architecture you would explain to a new teammate, either yourself or with your coding agent. The map stays open while you work: save a file and the map updates, work on a [Backlog.md](https://github.com/MrLesk/Backlog.md) task and it appears pinned to the components it touches, and review architecture diffs in the same pull request as the code.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/assets/workflow-dark.png">
    <source media="(prefers-color-scheme: light)" srcset=".github/assets/workflow-light.png">
    <img src=".github/assets/workflow-light.png" alt="groma.md scans your repository deterministically into a first map, then you or your coding agent curate it into C4 Markdown in Git that stays live as code changes" width="100%">
  </picture>
</p>

> [!NOTE]
> groma.md is free, MIT-licensed, and runs 100% locally with no account or backend. Scans run offline once scanners are installed, use deterministic code analysis, and call no AI service. **You can use groma.md entirely without AI.**

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/assets/blueprint-dark.png">
    <source media="(prefers-color-scheme: light)" srcset=".github/assets/blueprint-light.png">
    <img src=".github/assets/blueprint-light.png" alt="groma.md 1.0 four-step architecture workflow: 01 Scan with 25+ scanners, 02 Curate as OKF 0.2 Markdown, 03 Connect cross-repo flows and Backlog 2.0 tasks, 04 Verify drift with groma lint and PR diffs" width="100%">
  </picture>
</p>

---

## What's new in 1.0

- <img src=".github/assets/features/browser-map.svg" width="20" height="20" alt=""> **Isometric, 2D, and exploded 3D Layers.** Walk systems, containers, and components in Isometric, 2D overhead, or floating 3D Layers (`F2`), assign colors and 3D icons, filter by OKF tags with focus dimming, and browse on desktop or mobile. [Browser guide](docs/viewers/web/index.md)
- <img src=".github/assets/features/superprojects.svg" width="20" height="20" alt=""> **Multi-repo superprojects.** Mount child repositories recursively in `groma/config.json` (or via `groma project add`) to compose one unified C4 supergraph with cross-repo relationships, external links, and git-submodule history. [Superprojects](docs/viewers/web/index.md#multi-repository-superprojects-and-linked-external-systems)
- <img src=".github/assets/features/relationships.svg" width="20" height="20" alt=""> **Cross-repo interactive flows.** Chain relationships across components and repositories into named flows readers can step through on the map (with auto-panning active hops) or print in the terminal (`groma view <flow-id> --plain`). [Relationships and flows](docs/component-markdown.md)
- <img src=".github/assets/features/work.svg" width="20" height="20" alt=""> **Deep Backlog.md 2.0 integration.** Pin active Backlog tasks onto the components they touch, inspect acceptance criteria, plans, and file changes from the map, jump from a task reference straight to a flow, or embed Groma inside Backlog.md's Architecture sidebar. [Task links](docs/agent-instructions/backlog.md)
- <img src=".github/assets/features/drafts.svg" width="20" height="20" alt=""> **Drafts, virtual components, and CodeMirror 6 authoring.** Sketch planned systems, containers, and components as dashed ghosts until a scan matches their code and you accept them, or author rich element overviews with CodeMirror 6 right in the browser. [Draft lifecycle](docs/product-model.md#drafts)
- <img src=".github/assets/features/live-updates.svg" width="20" height="20" alt=""> **Live updates & rename reconciliation.** Saving code refreshes source evidence and detected relationships automatically while preserving curated links across Git file renames, including inside nested projects.
- <img src=".github/assets/features/lint.svg" width="20" height="20" alt=""> **Architecture drift & `groma lint`.** Catch unresolved source links, architecture drift, and possible duplicate logic automatically after scans, in Project Review, or in CI with `groma lint`. [Architecture findings](docs/architecture-findings.md)
- <img src=".github/assets/features/terminal.svg" width="20" height="20" alt=""> **Terminal Map TUI & canonical CLI.** Explore box-and-wire C4 diagrams directly in your terminal with `groma view` (`What` / `How` / `Tasks` tabs and revision history), search with `groma find`, and pipe `--plain` output straight into coding agents. [Terminal guide](docs/viewers/tui/index.md)
- <img src=".github/assets/features/history.svg" width="20" height="20" alt=""> **Git history & PR architecture diffs.** Rewind the map to any earlier commit or compare two commits (or uncommitted changes) on the map, and post interactive before-and-after comparisons on every pull request with `groma.md-action`.
- <img src=".github/assets/features/publish.svg" width="20" height="20" alt=""> **Read-only static export.** Run `groma export ./site` to publish a standalone static map of your working tree, a commit, a commit comparison, or a tag-filtered subset on GitHub Pages or any static host. [Static publication](docs/viewers/web/index.md#static-publication)

---

## Three surfaces, one OKF Markdown ledger

### Web Map 1.0

Run `groma web` for the interactive C4 studio: Isometric, 2D, and exploded 3D Layers, cross-repo flow stepping, CodeMirror 6 Markdown overview editing, `Cmd/Ctrl+K` jump search, Light/Dark/Blueprint themes, and live Backlog.md task pins.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/assets/flow-dark.webp">
    <source media="(prefers-color-scheme: light)" srcset=".github/assets/flow-light.webp">
    <img src=".github/assets/flow-light.webp" alt="groma.md 1.0 stepping through the cross-repo Complete a storefront purchase flow with glowing emerald active hop and step list" width="100%">
  </picture>
</p>

<details>
<summary>Preview exploded 3D Layers view (System, Container, and Component planes)</summary>
<br>
<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/assets/layers-dark.webp">
    <source media="(prefers-color-scheme: light)" srcset=".github/assets/layers-light.webp">
    <img src=".github/assets/layers-light.webp" alt="groma.md 1.0 exploded 3D Layers view separating System, Container, and Component architectural planes with live Backlog task pins" width="100%">
  </picture>
</p>
</details>

### Terminal Map (`groma view`)

Stay inside your terminal with `groma view`. Navigate the 3-pane box-and-wire C4 canvas with arrow keys, toggle Hierarchy (`t`) and Details (`d`), inspect `What` / `How` / `Tasks` tabs, and jump straight into declaration lines.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/assets/terminal-map-dark.svg">
    <source media="(prefers-color-scheme: light)" srcset=".github/assets/terminal-map-light.svg">
    <img src=".github/assets/terminal-map-light.svg" alt="groma.md Terminal Map showing the 3-pane Hierarchy, box-and-wire C4 canvas, and What/How/Tasks details pane" width="100%">
  </picture>
</p>

### Canonical CLI

Humans and coding agents share the exact same CLI (`groma agent-instructions` prints the full index of task-focused agent guides):

```sh
# Inspect the owner of any source file or print a flow's numbered steps
groma view src/orders.ts
groma view complete-a-storefront-purchase --plain

# Search elements and flows, check architecture drift, or scope to a child repo
groma find checkout orders --plain
groma lint
groma --in checkout-api view src/handlers/orders.ts

# Export a static map, commit diff, or tag-filtered view
groma export ./site
groma export ./diff-site --from main --revision HEAD
groma export ./public-api --include-filter public-api
```

[Agent guides](docs/agent-instructions/index.md)

---

## Get started

Three steps. Scan your code, then review and curate the map yourself or with your coding agent.

### 1. Install

```sh
npm i -g groma.md backlog.md
```

Backlog.md provides the live task pins shown on the map; groma.md works completely standalone without it. To run without Node.js, download the signed [standalone executable](https://github.com/MrLesk/groma.md/releases/latest) for your platform (macOS requires Apple Silicon).

### 2. Scan

```sh
cd your-repo
groma web     # scans and opens the browser map on http://127.0.0.1:4747
```

`groma web` scans your repository automatically at startup and serves the map. Started from an interactive terminal, it opens your default browser (`--no-open` keeps the browser closed). Agents and non-interactive scripts get only the printed address. On a new repository, `groma web` walks you through project setup and scanner selection visually.

### 3. Review and curate

The first scan gives you a starting map from deterministic code analysis. To turn it into your curated architecture, click **Copy prompt** on the first-scan notice and paste it into your coding agent:

```text
Curate this repository's architecture with Groma. Run groma agent-instructions and follow its curation workflow. Describe the architecture as it exists today; do not change application code.
```

You can also curate everything yourself via the browser or CLI (`groma instructions` and `--help`). Setup writes a short managed workflow block into `AGENTS.md` (and updates `CLAUDE.md` when present) so agents know where to start. Keep the map open while you work: edits appear live, and later scans preserve your curation.

---

## Multi-repo superprojects

List relative child repository paths under `projects` in `groma/config.json`, or add them from the CLI with `groma project add ./commerce ./platform ./analytics-pipeline`:

```json
{
  "projects": [
    "./commerce",
    "./platform",
    "./analytics-pipeline"
  ],
  "workSources": [
    { "id": "backlog" }
  ]
}
```

Opening `groma web` at the superproject root composes nested projects recursively into one interactive map:

- **Unified supergraph:** inspect systems, containers, components, and cross-repo relationships side by side, or switch into any child project from the top toolbar.
- **Cross-repo flows & Backlog pins:** trace end-to-end flows spanning multiple repositories and see live Backlog.md tasks pinned to each owning repository.
- **Scoped CLI & multi-repo export:** list mounted projects with `groma project list`, target one repository with `--in <project>`, and export combined working trees or `<project>=<commit>` comparison tuples with `groma export`.

---

## Groma.md + Backlog.md 2.0

Groma.md maps how your system is built. [Backlog.md 2.0](https://github.com/MrLesk/Backlog.md) tracks what people and coding agents are building next. Together, they keep specs, plans, tasks, and architecture synchronized as plain Markdown in Git:

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/assets/taskpin-dark.webp">
    <source media="(prefers-color-scheme: light)" srcset=".github/assets/taskpin-light.webp">
    <img src=".github/assets/taskpin-light.webp" alt="Backlog.md 2.0 task STORE-3 pinned directly onto Cart Drawer in groma.md 1.0 with acceptance criteria, implementation plan, and bottom Backlog task bar open" width="100%">
  </picture>
</p>

- **Click any pin on the map** to see the task's status, acceptance criteria, implementation plan, and modified files without leaving the architecture.
- **Embed Groma inside Backlog.md 2.0:** when both tools are installed, Backlog.md embeds the live Groma map directly inside its **Architecture** sidebar, syncing Light/Dark themes and jumping bidirectionally between tasks, components, and flows.
- **Zero lock-in:** link a task with `backlog task edit TASK-1 --add-ref checkout-form` or link a named flow; both tools remain completely independent and optional.

**[Explore Backlog.md 2.0](https://github.com/MrLesk/Backlog.md)** &middot; **[Live Backlog.md 2.0 board](https://mrlesk.github.io/Backlog.md/backlog/)**

---

## Plain Markdown, C4, OKF 0.2

The architecture lives in a `groma/` folder (or `.groma/`) as an [Open Knowledge Format 0.2](https://github.com/GoogleCloudPlatform/open-knowledge-format/blob/main/SPEC.md) bundle: one Markdown document per element (with its relationships), plus records for actors, external systems, groups, flows, and drafts. C4 gives the structure, OKF keeps it portable, and every file remains readable on GitHub or in any editor without groma.md. [Architecture Markdown contract](docs/component-markdown.md)

---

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
| Your favorite language or framework | [Submit an issue with your request](https://github.com/MrLesk/groma.md/issues) |

More languages arrive as [scanner plugins](docs/scanners/creating-a-plugin.md); add your own with `groma plugin add`. Each scanner's page describes what it reads. See [which relationships groma.md detects](docs/relationship-inference.md#current-inference-rule).

---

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

Nothing breaks. The architecture stays in your repository as ordinary Markdown in the Open Knowledge Format: one document per element, linked to each other, readable on GitHub or in any editor. To remove groma.md, delete the `groma/` folder and the block between `<!-- groma:start -->` and `<!-- groma:end -->` in your `AGENTS.md` or `CLAUDE.md`.

> ### Which languages does it support?

Each language or framework runs through a scanner plugin; see [Languages](#languages) for the current list. For another language, [write a scanner plugin](docs/scanners/creating-a-plugin.md) or [request one](https://github.com/MrLesk/groma.md/issues).

---

## Documentation and contributing

| Guide | What it covers |
| --- | --- |
| **[Documentation index](docs/index.md)** | Full map of Groma guides, commands, and workflows |
| **[Product model](docs/product-model.md)** | C4 hierarchy, drafts, virtual components, and curation rules |
| **[Browser guide](docs/viewers/web/index.md)** | Multi-repo superprojects, layers, tags, themes, and static export |
| **[Terminal guide](docs/viewers/tui/index.md)** | Keyboard navigation, revision history, and terminal views |
| **[Agent guides](docs/agent-instructions/index.md)** | Task-focused workflows for coding agents and Backlog.md integration |
| **[Contributing guide](CONTRIBUTING.md)** | Building from source, testing, and submitting PRs |
| **[groma.md manifesto](MANIFESTO.md)** | Why architecture belongs in Git as plain Markdown |
| **[What is a groma?](docs/what-is-a-groma.md)** | The Roman surveying instrument behind the name |

## License

groma.md is free and open source under the [MIT license](LICENSE).
