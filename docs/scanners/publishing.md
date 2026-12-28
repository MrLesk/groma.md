# Publish official scanners

Official scanners and the author contract remain in this repository. The shared
release workflow stages runnable packages, publishes them to npm, and then
builds groma.md with the exact published discovery metadata. The package manifests
own names, versions, detection rules and groma.md API requirements. Changed packages require new
versions; npm versions cannot be replaced. The workflow reuses exact versions
already published and publishes only missing versions. Bump every package whose
contents changed before starting a release.

Repository validation and the five platform scanner builds start together.
Each platform builds its independent scanners concurrently. Scanner publication
waits for validation and every platform build to succeed. The contract publishes
first, then the scanner packages publish concurrently. C# publishes its platform
runtime packages before its adapter. Each concurrent group
finishes all started work before reporting any failures or advancing.

groma.md builds then run in parallel across the five platforms, after scanner
publication makes their exact metadata available from npm. Release downloads and
platform npm packages publish in parallel after those builds. Before publishing
the `groma.md` launcher, the workflow installs each platform package from npm
on a matching runner and runs `groma --version`. All five binaries must report
the version in the release tag. The version update on main waits for both the
launcher and release downloads.

npm can accept a package before users can download it. Each platform makes up
to 60 install attempts, waiting 15 seconds between attempts. A binary that fails
to start or reports the wrong version stops verification immediately. If npm
is still catching up when verification times out, wait for the missing package
to become available and run `gh run rerun <run-id> --failed`. This retries the
failed checks without publishing successful packages again.

Prepare a draft GitHub release and review its version, target commit and changelog
with the maintainer before publishing it. Publishing the GitHub release starts
the shared workflow for both scanner packages and the main groma.md CLI.
To release changed scanners without a new groma.md version, run the same workflow
manually with `publish_scanners` enabled. Leave it disabled for a build-only run.

If the scanners published and the CLI failed before any CLI package or release
binary was published, finish the existing release with its tag and version.
Check the fixed workflow on a branch first, then run it from the release tag.

```sh
gh workflow run release.yml --ref <fix-branch> -f cli_release=check
gh workflow run release.yml --ref v0.8.0 -f cli_release=publish
```

The check builds and tests all five CLI binaries and stages the GitHub
downloads and npm packages in its runners. The publish run requires an
existing published GitHub release tag with no attached binaries. Confirm
its CLI package versions are still absent from npm before
starting it. Both runs use the exact scanner versions already on npm.

The author contract is `@groma/scanner`. Official packages use
`@groma/scanner-<id>`; the main CLI remains `groma.md`. Scanner manifests declare
their minimum groma.md API version in `groma.scanner.discovery.compatibility.groma`,
such as `>=0.5.0`. Newer stable groma.md versions remain eligible. Raise the minimum
only when a scanner uses an API introduced in a newer groma.md version, and verify
it against the supported examples before each release. Keep package versions coordinated with `@groma/scanner`
where it is a runtime dependency.

Language-version declarations do not restrict installation. Plugins validate
source inputs using their bundled analysis tools. Consumers do not prepare
project dependencies or install a language SDK.
Record the compiler versions exercised by release examples as validation evidence,
not as exact language-version requirements in discovery metadata.

The scanner build targets are macOS arm64, Linux x64 and arm64, and Windows x64
and arm64. Building an artifact and manually exercising it are separate claims:
record each explicitly.
Go, Rust, TypeScript and Swift packages include native workers. Java includes a
compiler runtime built with `jlink`; C# installs a host-specific self-contained
.NET runtime through an exact optional dependency.
Those assets are assembled per platform. Swift also carries its parser libraries
and the Swift runtime needed on Linux and Windows. Python includes CPython and its
standard library through Pyodide WebAssembly assets. Framework packages carry
their compiler libraries and TypeScript declarations. PHP bundles a JavaScript
parser and does not need a PHP runtime. Official packages scan supported
fresh checkouts without project dependencies or language tools on PATH.

For a local host build with Java, Go, Rust, .NET and the
[Swift build tools](swift/index.md#maintainer-build-and-validation) available:

```sh
bun install --frozen-lockfile --ignore-scripts
dotnet restore plugins/scanners/csharp/dotnet/Groma.CSharpScanner.csproj --locked-mode
bun scripts/scanner-release.ts stage /tmp/scanner-packages
```

This stages the contract and all official scanner packages without publishing them.
Maintainer builds may download scanner build dependencies and runtime packs.
Use these folders with `groma plugin add` for focused local validation. For a
multi-platform release, collect the staged host directories, then assemble them:

```sh
bun scripts/scanner-release.ts assemble /tmp/scanner-host-artifacts /tmp/scanner-release
```

Publication is a separate, explicit operation using the maintainer's npm login
or the existing GitHub trusted publisher. Configure package publishing access
for `MrLesk/groma.md`, workflow `release.yml`, before using CI publication.
For the first publication, run the Release workflow manually from the prepared
source branch. A manual run validates the repository and builds scanner artifacts
for all five targets; it does not publish. Download its `scanner-packages-*`
artifacts, assemble them, and publish with the maintainer's npm login. npm may
request approval in the browser. Then configure trusted publishing once for each package with npm 11.15.0 or later:

```sh
npm trust github @groma/scanner --repository MrLesk/groma.md --file release.yml --allow-publish
```

Repeat the command with each `@groma/scanner-<id>` name and each
`@groma/scanner-csharp-<platform>-<architecture>` runtime package. The package must already
exist, and npm requests two-factor approval for the trust change. Later GitHub
releases use the same workflow and publish automatically.
Do not put credentials or two-factor codes in repository files.

```sh
bun scripts/scanner-release.ts publish /tmp/scanner-release
```

The command refuses private or incomplete scanner release metadata. It publishes
the contract first, followed by the scanners concurrently. After successful publication,
the workflow installs their metadata into the build checkout before compiling:

```sh
bun scripts/scanner-release.ts catalog /tmp/scanner-release
bun run build
```

The catalog command waits for each exact version to appear in npm, then embeds
its published detection rules into the build checkout. It checks missing versions
every ten seconds, with one thirty-minute wait limit shared by the complete catalog.
Registry request errors stop the command immediately.
At installation time, groma.md resolves a suitable release from npm again; it never
uses a development manifest version as proof of availability. Publishing
never silently changes an existing project's recorded scanner selection.

A newly accepted npm upload may take time to appear in registry reads. The catalog
waits automatically for that delay. If it reaches its wait limit, confirm that the
missing exact version is visible with `npm view <package>@<version> version`, then
rerun the failed workflow jobs. Keep the existing release and package versions.

Record exact public package versions, built targets, manually exercised targets,
and the fresh-install and second-checkout restore results in the release task.
Use a disposable source-only copy of the existing Java/Angular/TypeScript acceptance
project and record its revision and scanner versions.
Each release host runs the packaged fresh-checkout suite before uploading:

```sh
GROMA_TEST_PACKAGES=/tmp/scanner-packages bun test --timeout 60000 test-bun/scanner-fresh-checkout.test.ts
```

The suite relocates each package. For C#, it packs and installs the adapter and
host runtime as separate tarballs and checks their upload sizes. It scans an independent fixture with an empty
home and only Git on PATH, checks useful local facts, repeats the scan and
compares source bytes. The JavaScript harness rejects network fetches.
This is evidence for the exercised host, not a claim of testing every target.
See [fresh-checkout validation](fresh-checkout-validation.md).
