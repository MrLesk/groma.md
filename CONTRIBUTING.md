# Contributing to groma.md

Thank you for helping build groma.md. This guide takes you from a fresh checkout to a verified change.

## Get approval before opening a pull request

Find an existing [GitHub issue](https://github.com/MrLesk/groma.md/issues) or open one describing the problem,
the change you propose and a small example of the expected result. **Wait for the maintainer to approve the
change in the issue before opening a pull request.** Link to that approval in the PR.

This applies to documentation too. A Backlog task records the work. It does not grant approval to open a PR.

## Start with the product

Read the [groma.md manifesto](MANIFESTO.md) to understand the product principles, then use the
[documentation index](docs/index.md) to find the contract or product flow relevant to your change. Architecture Markdown
is the source of truth for what groma.md represents and shows. It follows groma.md's strict OKF v0.3 architecture profile;
the [component Markdown contract](docs/component-markdown.md) defines its reserved files, metadata, body, and
relationships.

Keep each contribution focused on one approved outcome and one supported example.

## Set up the repository

Developing groma.md requires Bun 1.4.4 or newer and Node.js 24 or newer. Published macOS binaries are Apple Silicon only; Intel Macs are not a supported architecture.

```sh
bun install
bun run check
```

groma.md is written in TypeScript. Bun runs the CLI and both viewers. Tests under `test/` run on Node through `tsx`
(`bun run test:node`); tests under `test-bun/` run with `bun test` (`bun run test:viewer`). `bun run check` is the single
repository check: it runs Biome, typechecks the code, and runs both test suites. Every test loads architecture from
fixtures under `test/fixtures/`, never from the live `groma/` tree.

The Bun suite uses two worker processes, with each file isolated from other files. Each worker runs one test at a time,
so at most two cases run at once across the suite. Tests keep their own fixtures and cleanup; the worker count does not
change their assertions or time limits.

Biome applies its recommended lint rules and reports cognitive complexity above 15. Existing complexity warnings identify
cleanup work; do not add new ones. Biome formatting and import assist are disabled, so keep the surrounding file style
when making changes.

`bun install` applies the Parcel Watcher patch so Bun can embed native bindings in the executable.
When updating Parcel, review the patch against its platform packages. Run `bun test/fixtures/parcel-watch/probe.ts`
to check native file events. Then verify that the standalone map refreshes when a watched file changes.

## Repository structure

The repository uses Bun workspaces. The directory names describe responsibility:

- `packages/` contains shared contracts and reusable support code. For example, `@groma/scanner` defines the scanner
  contract and observation format, while `@groma/work-source` defines the work-source contract.
- `plugins/` contains packages that implement those contracts for a specific integration. Language scanners live under
  `plugins/scanners/`, and work-source adapters live under `plugins/work-sources/`.
- A plugin is a package with an extension role; it is not a different package format. Plugin packages depend on shared
  package contracts. The main application loads only the plugins a project lists in `config.json`; the Backlog.md work
  source is bundled into it, scanners are downloaded.
- Not every conceptual plugin is under `plugins/`. The TUI and web viewers are shipped with the main application under
  `src/viewers/`; their plugin boundary describes their role, not their directory.

## Build and release versions

Use these commands to build a standalone executable and check its version.

```sh
bun run build
./dist/groma --version
```

Groma uses bytecode so Bun can compile [WebAssembly loaded at runtime](https://bun.com/docs/compiler/compatibility#webassembly)
by installed scanners such as Python. An ahead-of-time build interprets those modules and slows scans.

Bun 1.5 builds [trim](https://bun.com/docs/compiler/size) four tools from the executable. These are the
ahead-of-time compiler, type checker, formatter and linter. Keep the Bun command line because Groma uses
it to look up and install scanner packages with the user's registry settings.

Run `bun test test-bun/compiled-scanner.test.ts` to verify local scanner dependencies and the embedded guide.
To verify a registry install using the built binary, run this check against the local test registry.

```sh
GROMA_TEST_CLI=dist/groma bun test test-bun/scanner-installation.test.ts --test-name-pattern '^packaged Groma'
```

On pull requests, the `release-build` job in the [CI workflow](.github/workflows/ci.yml) builds each release
executable on its release runner the way the release workflow does and runs the `packaged Groma` checks against it.

Windows produces `dist/groma.exe`. Pass an output path after `bun run build` to choose a different location.
The compiled executable embeds the browser renderer, dependency credit files, and the agent guide under `docs/` as asset directories (resolved through `compiledAsset` in `src/compiled-asset.ts` using `Bun.isStandaloneExecutable`), so it does not read those from the source checkout or run a bundler at runtime.

A release starts on the GitHub releases page: publish a release with a new `v*.*.*` tag on `main` and the release
notes. Publishing creates the tag and starts the release workflow; do not push tags by hand. Release CI sets
`package.json.version` directly from that tag, without its leading `v`, in the disposable build checkout before running
`bun run build`. The workflow attaches the binaries and `SHA256SUMS` to the release, publishes the platform npm packages (`groma.md-<platform>-<arch>`) before the root `groma.md` wrapper package, and commits the released version back to `main`.

`scripts/package-cli.ts` stages the npm packages. The root `groma.md` package installs the matching optional platform dependency and links `groma` to `scripts/npm/cli.cjs`, which launches the native executable. Direct downloads from the release page run without Node or Bun installed.

After every successful groma.md release, update the `groma-version` default in
[`groma.md-action/action.yml`](https://github.com/MrLesk/groma.md-action/blob/main/action.yml) and follow the
[Action release checklist](https://github.com/MrLesk/groma.md-action/blob/main/CONTRIBUTING.md#releases). This final release step verifies the new
groma.md version in the Action, publishes an approved Action release, and updates its major-version pointer. It is manual;
groma.md's release workflow does not update the Action repository.

### macOS release signing

Publishing the Apple Silicon CLI, including a manual `cli_release: publish` run, requires Apple credentials.
Pull requests, scanner builds and `cli_release: check` run without them.
[Release](.github/workflows/release.yml) runs [the signing script](scripts/sign-macos.sh) before uploading
the binary used by both npm and GitHub. Apple must accept the submission and the signed CLI must launch.
The ZIP is only for submission. macOS looks up the ticket online because
[Apple cannot attach a ticket to a standalone executable](https://developer.apple.com/documentation/security/customizing-the-notarization-workflow).

1. Create a GitHub Actions environment named `macos-signing` in the repository settings.
   Under **Deployment branches and tags**, select **Selected branches and tags** and allow only the tag pattern `v*.*.*`.
2. In Xcode, use **Settings → Apple Accounts → Manage Certificates** to create or select a
   [Developer ID Application certificate](https://developer.apple.com/help/account/certificates/create-developer-id-certificates/).
   Export it with its private key as a password-protected `.p12`.
3. In [App Store Connect](https://developer.apple.com/help/app-store-connect/get-started/app-store-connect-api),
   open **Users and Access → Integrations → App Store Connect API → Team Keys**. Generate a key with the
   **Developer** role. Save the `.p8` download, Key ID and Issuer ID. Keep both files outside the checkout.
4. Set the five environment secrets from a Mac. Replace the file paths below. The last three commands
   prompt for the export password, Key ID and Issuer ID.

```sh
repo=MrLesk/groma.md
base64 -i /path/to/certificate.p12 | gh secret set APPLE_CERTIFICATE_BASE64 -R "$repo" --env macos-signing
base64 -i /path/to/AuthKey_KEYID.p8 | gh secret set APPLE_NOTARY_KEY_BASE64 -R "$repo" --env macos-signing
gh secret set APPLE_CERTIFICATE_PASSWORD -R "$repo" --env macos-signing
gh secret set APPLE_NOTARY_KEY_ID -R "$repo" --env macos-signing
gh secret set APPLE_NOTARY_ISSUER_ID -R "$repo" --env macos-signing
```

## PR architecture comparisons

The **Groma architecture** workflow compares same-repository PRs automatically. External fork PRs require a maintainer
to review the PR, then choose **Actions → Groma architecture → Run workflow** on `main` and enter its number in
`pull-request`. The default `0` includes only same-repository PRs. A manual selection applies to that run; later fork
pushes need another manual run. Each deployment replaces the site with that run's maps and comparisons.

Comparison jobs keep the trusted base checked out and fetch the PR head as Git data. The workflow pins the Action commit
and selects the latest published Groma CLI independently through `groma-version: latest`. Both compared commits must use
a format the current reader can read. After a Groma release, run this workflow to verify the reader against committed
architecture.

## Before starting a feature

Describe every new supported product flow as a Gherkin scenario before implementation. The scenario is the semantic
authority: it names the user action and observable outcome without specifying terminal keystrokes or implementation
details. Do not create Gherkin scenarios solely to test UI rendering.

Confirm that the actor, entry point, observable result, and approved example are clear before changing code.

## Open a pull request

Before opening a pull request:

- Link the [maintainer's approval](#get-approval-before-opening-a-pull-request) in the GitHub issue.
- For code changes, create or identify one Backlog task and link it in the PR. Include its ID in the title or
  description. Standalone documentation changes do not require a Backlog task.
- Describe the actor, entry point, and observable result. For a new supported product flow, add its Gherkin scenario
  before implementation.
- Keep Backlog traceability current while working: record each changed repository file and add exact element IDs for
  affected scope not already linked by modified source files. Use the `backlog` CLI; do not edit task
  Markdown directly.
- Update canonical architecture or product documentation when the represented contract changes. Use groma.md commands for
  groma.md-owned architecture files instead of editing those files with generic tools.
- Do not add unrequested compatibility behavior, fallbacks, recovery paths, speculative abstractions, or unrelated
  cleanup.
- Test business logic and invariants rather than decorative UI details, exact labels, colors, borders, or architecture
  prose. Keep architecture fixtures under `test/fixtures/`.
- Run `bun run check` after code changes. For terminal changes, run the approved scenario in a PTY when the task
  requires it. Documentation-only PRs may skip the code test suite.
- Review the final diff for unrelated files and state the checks you ran, any checks you could not run, and any known
  limitations in the PR description.

## Make the change

- Follow the nearest existing implementation pattern and keep the path from entry point to result easy to explain.
- Update canonical Markdown when the represented architecture or product contract changes.
- Keep C4 identity and ownership in the nested `groma` mapping, standard OKF metadata at the top level, and long overview
  prose in the Markdown body. Do not add a duplicate level-one heading.
- Add focused lower-level tests for implementation rules that do not belong in a product-flow scenario.
- Do not add compatibility behavior, fallbacks, or speculative abstractions without an explicit product requirement.
- For Backlog-tracked work, record each changed file and any additional affected architecture scope on the task as
  you go, before changing the next file. [AGENTS.md](AGENTS.md) describes that loop under Backlog change tracking.

## Verify the result

Run the checks relevant to the change:

```sh
bun run check
```

For a terminal feature, finish by running its approved scenario through the real TUI in a PTY when the task requires a
terminal walkthrough.

Before handing off the change, review the diff, remove unnecessary complexity, and report which checks passed or could
not be run.
