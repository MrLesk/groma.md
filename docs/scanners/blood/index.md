# Blood scanner

The experimental `@groma/scanner-blood` plugin reads [Anomaly's Blood language](https://github.com/anomalyco/blood/tree/v0.0.24).
It uses a bundled Tree-sitter parser. A scan needs no Blood installation,
project dependencies, network access or build. It never runs project code.

## Install a local build

From the Groma checkout, build the plugin into a folder in the project
you want to scan. Use a new folder for the package.

```sh
bun install --ignore-scripts
bun plugins/scanners/blood/build.ts /path/to/project/tools/blood-scanner
```

From that project's root, run `groma init` if needed, then run

```sh
groma plugin add ./tools/blood-scanner
groma scanner check
groma scan
```

## Source selection

Groma discovers `.blood` files. The default selection leaves out `test/`,
`tests/`, `generated/`, `tests.blood`, `*_tests.blood` and `*_spec.blood`.
Change the scanner's `include` and `exclude` lists in Groma's `config.json`
to change that selection.

The nearest selected `package.blood` gives a file its source root and
package name. Files without one belong to the repository root.
Package and workspace manifests and `Migration` records have no Code
ownership. The scanner does not evaluate workspace members, source
directories, batches or dependencies.

## What appears in Code

The outline shows top-level functions, structs, enums, traits, services
and layers with their methods. A dotted function such as `Line.total`
belongs to `Line` when the type is declared in the same file and namespace
or its name starts with an uppercase letter. A trait implementation adds
methods to the implementing type. A method in another file has a type row
in that file. Code references use the written name of a declaration and
`Type.member` for a member. Fields, aliases, constants, inline tests and
generated implementations stay out of the outline.

In [Blood v0.0.24](https://github.com/anomalyco/blood/blob/v0.0.24/docs/guide/language.md),
`pub` and unmarked items are public. Groma shows an unqualified `priv`
item as internal because other files in the same package and namespace
can use its bare name. Private methods are file-local.

## Execution evidence

A [public `main` function](https://github.com/anomalyco/blood/blob/v0.0.24/docs/guide/packages.md)
with a body, no type parameters or arguments, and an omitted, `()` or
`u8` return type identifies a program. Only its own file is known to belong
to that entry. A package, namespace or library export alone cannot place
other files in an application.

Named function bodies supply operations. Calls include ordinary, generic
and trailing-block calls. The scanner skips patterns, declaration headers,
closures and quoted code. A service signature or external binding has no
local body. Call targets stay unresolved because the parser cannot prove
name resolution or which layer supplies a service. The scanner does not
infer HTTP connections or compare duplicate bodies.

The grammar comes from Blood v0.0.24 with a patch for tagged strings,
migration records and match cases that start a line with a negative
number. A syntax error or missing token stops the Blood scan with a file,
line and column. Groma keeps the last successful Blood scan. The parser
does not check types or validate a build. See `THIRD-PARTY-NOTICES.txt`
for the revision, license and rebuild steps.

[Validation on real projects](validation.md)
