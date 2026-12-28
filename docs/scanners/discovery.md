# Discover project scanners

Run discovery from a Git repository, before or after groma.md initialization:

```sh
groma scanner discover
groma scanner discover --json
```

Discovery prints one page of its findings, recommendations, configured
scanners, and coverage limits, with `--max-count`, `--skip`, and `--count` as in
the other plain commands; `--json` stays complete.

Discovery reads project declarations, preserves their repository-relative
evidence paths, and matches rules from official plugin manifests and selected
installed third-party plugin manifests. It
does not install or execute plugins, run project builds, change scanner
selection, or write architecture. Rerun it after adding a nested application
to see the additional support needed alongside the existing selection.

In the live web map, **Settings** and its **Plugins** menu entry show a small
numeric badge for matching scanner recommendations that are not configured.
Open **Plugins** to inspect the Recommended rows, matching project files and
**Install** actions. The count refreshes with plugin settings, including after
installation, and the badge disappears at zero. Configured scanners, missing
local copies, work sources and version updates do not count. Scanner problems
keep their separate warning and actions; recommendations do not install automatically.

## Supported declarations

Discovery reads tracked and unignored untracked files at every repository
depth. These rules are declared by the current official plugins:

| Declaration | Discovery evidence |
| --- | --- |
| `package.json` | `typescript`, `@angular/core`, `vue`, and `react` in dependency sections, with their declared version or range |
| `tsconfig.json` | TypeScript project configuration; it does not declare the compiler version |
| `*.js`, `*.mjs`, `*.cjs`, `*.jsx` | JavaScript source; no package manifest is required |
| `*.csproj` | C# project and literal `TargetFramework` or `TargetFrameworks` values |
| `go.mod` | Go module and its `go` version directive |
| `pom.xml` | Maven project and literal `java.version`, `maven.compiler.release`, or `maven.compiler.source` values; `org.springframework.boot` is a framework clue |
| `build.gradle`, `build.gradle.kts` | Gradle build script and the first literal `JavaLanguageVersion.of(...)` or `JavaVersion.VERSION_...` value, when present; Java sources are not verified |
| `*.php` | PHP source; no Composer manifest is required |
| `pyproject.toml` | Python project configuration and literal `project.requires-python`, when present |
| `setup.py`, `setup.cfg`, `requirements.txt` | Python project or dependency declaration |
| `Cargo.toml` | Cargo package or workspace, with a literal package `rust-version` when present |
| `*.swift` | Swift source; no package manifest is required |
| `*.rb`, `*.gemspec`, `Gemfile`, `config/routes.rb` | Ruby source or package files, and Rails routing configuration |
| `mix.exs`, `lib/*_web/router.ex` | Mix project and its literal `elixir` requirement, and a Phoenix router in the generator's location; Ash has no discovery clue |
| `*.scala` | Scala source; compiler version and build configuration are unverified |
| `*.kt` | Kotlin source; compiler version and build configuration are unverified |
| `*.c` | C source; preprocessor and build configuration are unverified |
| `*.cpp`, `*.cc`, `*.cxx`, `*.C`, `*.hpp`, `*.hh`, `*.hxx` | C++ source; build configuration and preprocessor branches are unverified |
| `*.ads`, `*.adb` | Ada source; build configuration and entry points are unverified |
| `*.dart` | Dart source; Flutter, Serverpod, and build configuration are unverified |
| `*.mq5` | MQL5 source; preprocessor configuration is unverified |
| `*.mojo`, `*.🔥` | Mojo source files |
| `*.blood` | Blood source and package files |
| `*.cbl`, `*.cob` (case-insensitive) | COBOL source files; dialect and runtime configuration are unverified |
| `*.asm` | Assembly source; NASM x86-64 compatibility and assembly entry must be confirmed |
| `*.R`, `*.r` | R source; syntax analysis without executing R |

A file-presence rule whose patterns are all extension globs, such as `*.php`
and `*.swift`, reports one line per technology with the number of matching
files and the first path:

```text
php	version unresolved	PHP source files: 21 files; first plugins/php/src/plugin.php
```

Every other rule prints one line per matching file for exact names such as
`tsconfig.json` or `setup.py`, and one per declaration for a parsed project
file such as `*.csproj` or `package.json`. The `--json` result always lists
every finding.

Dependency and generated directories are excluded by path segment:
`node_modules`, `vendor`, `target`, `dist`, `build`, `obj`, `.gradle`,
`.angular`, `coverage`, and `generated`. Git metadata and groma.md architecture
directories are also excluded. A project deliberately placed under one of
these names is outside this discovery scope. In an initialized project, discovery
also honors the shared `exclude` patterns in groma.md's `config.json`.

Discovery does not evaluate Maven/MSBuild properties, inherited settings,
profiles, Gradle scripts, or Cargo workspace inheritance. Literal XML tags
are lightweight clues, not an evaluated compiler project. Unresolved
versions remain visible in their finding rows. Malformed JSON/TOML declarations
and unsupported technologies produce separate coverage limits.
Installed project tooling provides semantic confirmation later. These rules
do not promise to identify every language or framework in a repository.

A framework dependency is not proof of runtime use. For example, finding
Spring Boot does not mean that the Java scanner understands Spring wiring.
Discovery reports that framework coverage separately.

## Official candidates and availability

Each plugin owns `groma.scanner.discovery` in its `package.json`: supported
technologies, detection rules, and optional release compatibility. Its package
name, version, and description use the standard manifest fields.

The official selection in
[`src/scanner/modules/official-catalog.ts`](../../src/scanner/modules/official-catalog.ts)
imports those manifests. The existing groma.md build embeds their data; it does
not execute the optional plugins or contact a registry for discovery. Updating
an existing plugin's metadata and rebuilding groma.md updates its recommendations.
Adding an official plugin requires adding its manifest to the selection.
Newly introduced official scanners become discoverable after updating Groma to a
release whose embedded catalogue includes their metadata.
There is no separately maintained technology detector or compatibility table.

Every detected official technology offers Install. Detection neither contacts npm
nor claims that a development manifest is a published release. Installation reads
published package metadata, chooses the newest stable release satisfying the
groma.md API requirement and this computer's OS/CPU, then records the exact version.
Missing language versions, prereleases, version ranges, Go minimum directives and
.NET framework names do not disable installation. The scanner validates its
actual projects when it runs.

Third-party authors use the same [metadata contract](creating-a-plugin.md#discovery-metadata).
Users can add an unlisted package by name. groma.md does not search for third-party
packages remotely; installed third-party metadata participates in project matching.
Settings suppress equivalent official recommendations when a selected plugin
covers those technologies. A plugin without discovery metadata remains runnable
and has unknown project matching.

The discovery result distinguishes:

- `configured`: keep the project's existing selection, even when its package is missing.
- `installable`: offer the recommended package; resolve its published version during installation.
- `incompatible`: an installed plugin requires a different groma.md API version.
  Its code is not loaded; update groma.md or explicitly change the plugin version.

Dependency findings retain declared and installed versions as diagnostic evidence.
They do not decide whether a language or framework can be scanned. Compiler and
project tooling own that decision.

One candidate covers all findings for its technology. The catalog currently
offers one official candidate per supported technology, so there is no ranking
or numerical confidence score. Existing configured scanners remain selected
even when no matching declaration is found. The JSON result exposes findings,
inventory, recommendations, and coverage limits for the installation workflow.

Angular is complementary to the TypeScript scanner even when both inspect the
same files. Angular's compiler compatibility and its own compatible TypeScript
tooling are separate from the TypeScript scanner's native TypeScript 7 SDK. Discovery proposes both scanners when applicable; it does not replace
TypeScript to avoid shared file coverage.

Vue and React add complementary framework evidence when TypeScript is also selected.
Their dependency declarations do not prove complete framework runtime analysis.
