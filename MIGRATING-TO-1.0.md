# Upgrading groma.md from 0.8 to 1.0

Keep your existing `groma/` or `.groma/` directory. Groma 1.0 reads the saved map,
including the names, descriptions and relationships you curated. You can skip
`groma init` and the first-scan setup.

## Upgrade and check the saved map

Commit or back up your project first so you can review any changes. Upgrade
with the same method you used to install Groma. For npm, once 1.0 is available,
run `npm install -g groma.md@1`.

From the repository root, run these checks before scanning.

```sh
groma --version
groma view --plain
groma plugin list
```

Check that the version starts with `1.` and the map shows your project.
Use `groma view <id> --plain` to check a familiar component and its connections.
You can read the saved map even if a scanner is missing.

## Restore missing plugins

If all configured plugins are available, skip this step. If a plugin is
missing, review the list before running `groma plugin install`. This restores
missing plugins across the project. It can install the Backlog CLI and select
a newer compatible npm scanner. For a local scanner, restore its directory
at the configured path.

## Open your map

Run `groma web` to scan and open the map, or `groma scan` to refresh it
from the terminal. Check that a familiar component still owns the expected
source files.

### If you use Backlog.md

If you also upgrade Backlog, follow the [Backlog 2.0 migration guide](https://github.com/MrLesk/Backlog.md/blob/main/MIGRATING-TO-2.0.md).

- If `groma plugin list` shows `workSource backlog found`, keep the existing
  entry. Its version is the minimum Backlog CLI version. An entry for
  `1.57.4` works with Backlog 2.0.
- If there is no Backlog entry and you want pins on the standalone map,
  run `groma plugin add backlog` in the project that owns the tasks.

On the map, look for a task that references a component ID or one of its
source files. If you use the embedded map, run `backlog browser`
and select **Architecture**. See [Linking tasks to the map](docs/agent-instructions/backlog.md)
for the reference format.

## Review changes after the upgrade

Check the following changes before committing them.

- Groma refreshes older managed instruction blocks in `AGENTS.md` and
  `CLAUDE.md` when you run a project command. Text outside the blocks stays
  in place.
- Scans can update source references. By default, Groma also checks for
  compatible npm scanner updates and records new selections in `config.json`.
  See [automatic scanner updates](docs/config.md#automatic-scanner-updates).
- If you still have only `scanners.json`, Groma reads it directly. The next
  settings write saves `config.json` and removes the old file. If both files
  exist, [`config.json` takes precedence](docs/config.md#upgrading-from-scannersjson).
