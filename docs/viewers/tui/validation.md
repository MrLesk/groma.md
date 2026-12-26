# TUI map validation

Check a change to the terminal map in a running `groma view`. The [guide](index.md)
describes the behavior and the [review examples](interaction-spec.md) how it is judged.
These rules hold at every zoom and terminal size:

- Boxes stand apart on what holds them, and every box and line has room for its text.
- Neighbours on the web map keep their sides. In a crowded map a pair may still swap now and then.
  Only System and Containers set them above each other instead of side by side, or the
  reverse, and only when the map does not fit otherwise.
- Choosing something moves no box. A zoom, a change of the architecture and a new room for the map set
  it out anew. A map that does not fit beside an open pane keeps its boxes where they are.
- A route starts and ends beside its boxes and crosses neither a box nor a text.
  Following the lines from any start to any arrowhead reads a relationship that exists.
- What is chosen, the end of a flow's step, and what a task touches are in view.
- The map never shows ground beyond its edges while it is larger than the window.
- The map rests once a zoom or a glide ends, except while a flow is lit.

`test-bun/map-layout.test.ts`, `map-routes.test.ts` and `map-navigation.test.ts`
hold these rules for the fixture worlds. They cannot tell whether a map is easy to
read, so look at it too.

The automated terminal procedure requires `tui-test` on `PATH` in the
shell running it, plus Bun and the installed project dependencies.
Check availability with `Get-Command tui-test` in PowerShell or
`command -v tui-test` in Bash. It is a separate validation tool, not
a dependency required to run groma.md.

Drive `groma view` with `tui-test`. Read the terminal, send keys, and
capture a screenshot. Wait for idle, or for a text while a flow is lit. Do not wait
for a human screenshot.

### Windows (PowerShell)

```powershell
$gromaTuiSession = "groma-view-$PID"
$gromaTuiArtifacts = Join-Path ([System.IO.Path]::GetTempPath()) ("groma-tui-test-" + [guid]::NewGuid())
New-Item -ItemType Directory -Path $gromaTuiArtifacts | Out-Null
try {
    tui-test run --session $gromaTuiSession --cols 120 --rows 36 --cwd (Get-Location).Path bun src/cli.ts view
    tui-test wait idle --session $gromaTuiSession --timeout 10000
    tui-test text --session $gromaTuiSession
    tui-test press --session $gromaTuiSession Enter
    tui-test wait idle --session $gromaTuiSession --timeout 10000
    tui-test screenshot --session $gromaTuiSession (Join-Path $gromaTuiArtifacts 'frame.svg')
} finally {
    tui-test close --session $gromaTuiSession
}
```

### macOS and Linux (Bash)

```bash
GROMA_TUI_SESSION="groma-view-$$"
GROMA_TUI_ARTIFACTS=$(mktemp -d /tmp/groma-tui-test.XXXXXX)
trap 'tui-test close --session "$GROMA_TUI_SESSION" >/dev/null 2>&1 || true' EXIT
tui-test run --session "$GROMA_TUI_SESSION" --cols 120 --rows 36 --cwd "$PWD" bun src/cli.ts view
tui-test wait idle --session "$GROMA_TUI_SESSION" --timeout 10000
tui-test text --session "$GROMA_TUI_SESSION"
tui-test press --session "$GROMA_TUI_SESSION" Enter
tui-test wait idle --session "$GROMA_TUI_SESSION" --timeout 10000
tui-test screenshot --session "$GROMA_TUI_SESSION" "$GROMA_TUI_ARTIFACTS/frame.svg"
tui-test close --session "$GROMA_TUI_SESSION"
trap - EXIT
```

Look at all four zooms, a chosen component, the details, and a large size such as 200x60.
