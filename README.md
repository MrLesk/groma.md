<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/assets/lockup-dark.svg">
    <source media="(prefers-color-scheme: light)" srcset=".github/assets/lockup.svg">
    <img src=".github/assets/lockup.svg" alt="groma.md" width="300">
  </picture>
</p>

<p align="center">
  <strong>Your architecture, alive.</strong><br>
  A live C4 map of your repo or multi-repo workspace, saved as OKF 0.3 Markdown in Git.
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
    <img src=".github/assets/web-light.gif" alt="groma.md showing a multi-repo Orbit Cloud map: Isometric C4 overview, 3D Layers, 2D view, stepping through a cross-repo checkout flow, and opening a live Backlog.md task pin" width="100%">
  </picture>
</p>

<p align="center">
  <a href="https://mrlesk.github.io/groma.md/architecture/auto/"><img src=".github/assets/explore-live-map.svg" alt="Explore the live map" width="232" height="48"></a>
</p>

<p align="center">
  <a href="https://github.com/MrLesk/groma.md-action/pull/4">See automatic PR architecture diffs</a> &middot;
  <a href="https://github.com/MrLesk/Backlog.md">Companion task board: Backlog.md</a> &middot;
  <a href="MIGRATING-TO-1.0.md">Upgrading from 0.8?</a>
</p>

groma.md scans your code into a first [C4](https://c4model.com) architecture map. Curate it into the architecture you would explain to a new teammate, either yourself or with your coding agent. Keep the map open while you work: save a file and the map updates, work on a [Backlog.md](https://github.com/MrLesk/Backlog.md) task and it appears pinned to the components it touches, and review architecture changes in the same pull request as the code.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/assets/how-it-works-dark.png">
    <source media="(prefers-color-scheme: light)" srcset=".github/assets/how-it-works-light.png">
    <img src=".github/assets/how-it-works-light.png" alt="groma.md four-step workflow: 01 Scan with 25+ scanners, 02 Curate in Git as Markdown, 03 Connect cross-repo flows and Backlog.md tasks, 04 Check drift with groma lint and PR diffs" width="100%">
  </picture>
</p>

> [!NOTE]
> groma.md is free, MIT-licensed, and runs 100% locally with no account or backend. Scans run offline once scanners are installed, use static code analysis, and call no AI service. **You can use groma.md completely without AI.**

---

## What you get

- <img src=".github/assets/features/browser-map.svg" width="20" height="20" alt=""> **Isometric, 2D, and 3D Layers.** Explore systems, containers, and components in Isometric, 2D, or stacked 3D Layers (`F2`), set custom colors and 3D icons, and filter by tags. [Browser guide](docs/viewers/web/index.md)
- <img src=".github/assets/features/superprojects.svg" width="20" height="20" alt=""> **Multi-repo projects.** Mount child repos in `groma/config.json` (or run `groma project add`) for one combined C4 map with cross-repo connections and submodule history. [Multi-repo guide](docs/viewers/web/index.md#multi-repository-superprojects)
- <img src=".github/assets/features/relationships.svg" width="20" height="20" alt=""> **Cross-repo flows.** Link steps across components and repos into named flows you can step through on the map or print with `groma view <flow-id> --plain`. [Relationships and flows](docs/component-markdown.md)
- <img src=".github/assets/features/work.svg" width="20" height="20" alt=""> **Live Backlog.md integration.** Pin active Backlog tasks onto the components they touch, read acceptance criteria and file diffs on the map, or embed Groma inside Backlog.md. [Task links](docs/agent-instructions/backlog.md)
- <img src=".github/assets/features/drafts.svg" width="20" height="20" alt=""> **Drafts, virtual components, and browser editing.** See a plan on the map in dashed lines before anyone writes the code, or edit component descriptions directly in the browser. [Draft lifecycle](docs/product-model.md#drafts)
- <img src=".github/assets/features/live-updates.svg" width="20" height="20" alt=""> **Live updates & Git renames.** Saving code refreshes file links and detected connections right away while keeping your edits intact when files are renamed.
- <img src=".github/assets/features/lint.svg" width="20" height="20" alt=""> **Drift checks & `groma lint`.** Spot broken source links, outdated references, and possible duplicate code automatically after scans, in Project Review, or in CI. [Architecture findings](docs/architecture-findings.md)
- <img src=".github/assets/features/terminal.svg" width="20" height="20" alt=""> **Agent-friendly CLI.** Find which component owns any file (`groma view src/orders.ts`), search elements and flows (`groma find`), and pass `--plain` output straight to coding agents. [Agent guides](docs/agent-instructions/index.md)
- <img src=".github/assets/features/history.svg" width="20" height="20" alt=""> **Git history & PR diffs.** Rewind to any commit, compare two commits (or uncommitted changes) on the map, and post interactive before-and-after diffs on pull requests.
- <img src=".github/assets/features/publish.svg" width="20" height="20" alt=""> **Read-only static export.** Run `groma export ./site` to publish a standalone map of your working tree, a commit, a commit diff, or a tag-filtered view. [Static publication](docs/viewers/web/index.md#static-publication)

---

## Browser map & CLI

### Browser map

Run `groma web` for the interactive C4 map: Isometric, 2D, and stacked 3D Layers, step-by-step cross-repo flows, in-browser Markdown editing, `Cmd/Ctrl+K` quick search, Light/Dark/Blueprint themes, and live Backlog.md task pins.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/assets/flow-dark.webp">
    <source media="(prefers-color-scheme: light)" srcset=".github/assets/flow-light.webp">
    <img src=".github/assets/flow-light.webp" alt="groma.md stepping through the cross-repo Complete a storefront purchase flow with the active step highlighted and full step list open" width="100%">
  </picture>
</p>

<details>
<summary>Preview stacked 3D Layers view (System, Container, and Component levels)</summary>
<br>
<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/assets/layers-dark.webp">
    <source media="(prefers-color-scheme: light)" srcset=".github/assets/layers-light.webp">
    <img src=".github/assets/layers-light.webp" alt="groma.md stacked 3D Layers view separating System, Container, and Component levels with live Backlog task pins" width="100%">
  </picture>
</p>
</details>

### CLI

Humans and coding agents share the same CLI (`groma agent-instructions` lists the task-focused agent guides):

```sh
# Check which component owns a file, or print a flow's steps
groma view src/orders.ts
groma view complete-a-storefront-purchase --plain

# Search elements and flows, check for drift, or target a child repo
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

Backlog.md provides the live task pins on the map; groma.md works completely standalone without it. To run without Node.js, download the signed [standalone executable](https://github.com/MrLesk/groma.md/releases/latest) for your platform (macOS requires Apple Silicon).

### 2. Scan

```sh
cd your-repo
groma web     # scans and opens the browser map on http://127.0.0.1:4747
```

`groma web` scans your repo automatically at startup and serves the map. Run from an interactive terminal, it opens your default browser (`--no-open` keeps the browser closed). Agents and non-interactive scripts get only the printed URL. On a new repo, `groma web` walks you through setup and scanner selection in your browser.

### 3. Review and curate

The first scan creates a starting map from static code analysis. To turn it into your curated architecture, click **Copy prompt** on the first-scan notice and paste it into your coding agent:

```text
Curate this repository's architecture with Groma. Run groma agent-instructions and follow its curation workflow. Describe the architecture as it exists today; do not change application code.
```

You can also curate everything yourself in the browser or CLI (`groma instructions` and `--help`). Setup adds a short managed block to `AGENTS.md` (and updates `CLAUDE.md` when present) so agents know where to start. Keep the map open while you work: edits show up live, and later scans keep your curation.

---

## Multi-repo projects

List relative child repo paths under `projects` in `groma/config.json`, or add them from the CLI with `groma project add ./commerce ./platform ./analytics-pipeline`:

```json
{
  "projects": [
    "./commerce",
    "./platform",
    "./analytics-pipeline"
  ],
  "workSources": [
    { "id": "backlog", "version": "1.57.4" }
  ]
}
```

Opening `groma web` at the root combines nested repos into one interactive map:

- **One combined map:** view systems, containers, components, and cross-repo connections side by side, or switch into any child repo from the top bar.
- [**Shared systems**](docs/component-markdown.md#system-mappings) let one row in the superproject show a common dependency like Stripe once across all its clients.
- **Cross-repo flows & Backlog pins:** trace end-to-end flows across repos and see live Backlog.md tasks pinned to each repo.
- **Per-project CLI & export:** list mounted repos with `groma project list`, target one repo with `--in <project>`, and export combined working trees or `<project>=<commit>` comparisons with `groma export`.

---

## Groma.md + Backlog.md

Groma.md maps how your system is built. [Backlog.md](https://github.com/MrLesk/Backlog.md) tracks what people and coding agents are building next. Together, they keep specs, plans, tasks, and architecture in sync as plain Markdown in Git:

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/assets/taskpin-dark.webp">
    <source media="(prefers-color-scheme: light)" srcset=".github/assets/taskpin-light.webp">
    <img src=".github/assets/taskpin-light.webp" alt="Backlog.md task STORE-3 pinned directly onto Cart Drawer in groma.md with acceptance criteria, implementation plan, and bottom Backlog task bar open" width="100%">
  </picture>
</p>

- **Click any pin on the map** to read the task's status, acceptance criteria, plan, and changed files without leaving the architecture.
- **Embed Groma inside Backlog.md:** when both tools are installed, Backlog.md embeds the live Groma map directly inside its **Architecture** sidebar, syncing Light/Dark themes and jumping back and forth between tasks, components, and flows.
- **Zero lock-in:** link a task with `backlog task edit TASK-1 --add-ref checkout-form` or link a named flow; both tools stay completely independent and optional.

**[Explore Backlog.md](https://github.com/MrLesk/Backlog.md)** &middot; **[Live Backlog.md board](https://mrlesk.github.io/Backlog.md/backlog/)**

---

## Plain Markdown, C4, OKF 0.3

The architecture lives in a `groma/` folder (or `.groma/`) as an [Open Knowledge Format 0.3](https://github.com/open-knowledge-format/open-knowledge-format/blob/main/SPEC.md) bundle: one Markdown file per element (with its relationships), plus files for actors, external systems, groups, flows, and drafts. C4 gives the structure, OKF keeps it portable, and every file stays readable on GitHub or in any editor without groma.md. [Architecture Markdown contract](docs/component-markdown.md)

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
| [Blood](docs/scanners/blood/index.md) | 🧪 Experimental |
| [MQL5](docs/scanners/mql5/index.md) | 🧪 Experimental |
| [COBOL (IBM fixed format)](docs/scanners/cobol/index.md) | 🧪 Experimental |
| [Assembly (NASM x86-64, Linux ELF64)](docs/scanners/nasm/index.md) | 🧪 Experimental |
| Your favorite language or framework | [Submit an issue with your request](https://github.com/MrLesk/groma.md/issues) |

More languages arrive as [scanner plugins](docs/scanners/creating-a-plugin.md); add your own with `groma plugin add`. Each scanner's page describes what it reads. See [which relationships groma.md detects](docs/relationship-inference.md#current-inference-rule).

---

## FAQ

> ### Why can't I just ask my agent to draw an architecture diagram?

You can, and the diagram will be right on the day it is drawn. After that it is a static picture: it falls behind with every commit, and asking again gives you a new drawing that you cannot compare with the old one.

groma.md keeps the architecture live. Your agent's curation is saved as Markdown in your repo, and the map follows the code from there: saving a file updates it, later scans keep what your agent wrote, and you can compare any two commits, or your uncommitted changes, to see how the architecture changed.

> ### Does groma.md send my code anywhere?

No. groma.md runs on your machine and needs no account. It reads your repo, writes Markdown into it, and serves the map on localhost. It calls no AI service. You can curate the map yourself; if you use a coding agent, check how that agent handles your code. groma.md's only network requests look up and download the scanner packages you install.

> ### Won't the next scan overwrite what my agent wrote?

No. Once a file exists, scans refresh only its code references: the symbols in the files it owns. Names, descriptions, groups, the files your agent combined, and the relationships it added stay as written. New files show up as new components for your agent to place.

> ### Can I see architecture changes in pull requests?

Yes. The architecture is Markdown in the same repo, so its changes are part of the pull request. On public repos, the groma.md GitHub Action comments on pull requests with change counts and a link to an interactive before-and-after map. [See it on a pull request](https://github.com/MrLesk/groma.md-action/pull/4) or [add it to your repository](https://github.com/MrLesk/groma.md-action#add-pr-comparisons).

> ### What happens if I stop using groma.md?

Nothing breaks. The architecture stays in your repo as ordinary Markdown in the Open Knowledge Format: one file per element, linked together, readable on GitHub or in any editor. To remove groma.md, delete the `groma/` folder and the block between `<!-- groma:start -->` and `<!-- groma:end -->` in your `AGENTS.md` or `CLAUDE.md`.

> ### Which languages does it support?

Each language or framework runs through a scanner plugin; see [Languages](#languages) for the current list. For another language, [write a scanner plugin](docs/scanners/creating-a-plugin.md) or [request one](https://github.com/MrLesk/groma.md/issues).

---

## Documentation and contributing

| Guide | What it covers |
| --- | --- |
| **[Documentation index](docs/index.md)** | Full index of Groma guides, commands, and workflows |
| **[Product model](docs/product-model.md)** | C4 hierarchy, drafts, virtual components, and curation rules |
| **[Browser guide](docs/viewers/web/index.md)** | Multi-repo projects, layers, tags, themes, and static export |
| **[Agent guides](docs/agent-instructions/index.md)** | Task-focused workflows for coding agents and Backlog.md integration |
| **[Contributing guide](CONTRIBUTING.md)** | Building from source, testing, and submitting PRs |
| **[groma.md manifesto](MANIFESTO.md)** | Why architecture belongs in Git as plain Markdown |
| **[What is a groma?](docs/what-is-a-groma.md)** | The Roman surveying instrument behind the name |

## License

groma.md is free and open source under the [MIT license](LICENSE).
