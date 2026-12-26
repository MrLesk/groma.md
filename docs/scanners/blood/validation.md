# Blood scanner validation

These checks used Groma 1.0.0 on macOS arm64 with local builds of
`@groma/scanner-blood` 0.1.0 and, for the two web projects,
`@groma/scanner-typescript` 0.2.8. Both used their default selections.
Blood selected `**/*.blood` with the exclusions in its manifest.

## Repositories

The counts distinguish selected inputs (including manifests) from source
files that received a Code owner. The last column counts Blood programs.

| Repository and revision | Blood inputs | Blood files | TypeScript files | Programs |
| --- | ---: | ---: | ---: | ---: |
| [benzend/blood-solid-starter](https://github.com/benzend/blood-solid-starter/tree/40dc8f07a1eb5b15509a550886f688e93558cb70) | 13 | 12 | 11 | 1 |
| [Taskmaster-1/parallel-worlds](https://github.com/Taskmaster-1/parallel-worlds/tree/b5dc0917e50920860ae81ff2610ff434db9b0626) | 7 | 6 | 13 | 0 |
| [anomalyco/thorn](https://github.com/anomalyco/thorn/tree/09cbc7b63f8d21a33768423d40206fd404f372fa) | 35 | 30 | — | 2 |
| [anomalyco/blood](https://github.com/anomalyco/blood/tree/41b020de0f8213cccfbd1d538d937ca0eb4b9c1a) | 3,690 | 3,493 | — | 73 |

To repeat the check in a fresh checkout, run `groma scanner discover`,
initialize a map, add the built packages, run `groma scanner check` and
scan twice.
No application dependencies were installed and no application was built
or run. Blood passed readiness. The TypeScript scanner checks compatibility
during the scan.

Every source file had one owner. Architecture Markdown was byte-identical
on the second scan, including IDs and relationships. Project source
stayed unchanged. Both scanners supplied Code outlines in the mixed
projects. No scan produced a relationship between components.

## Source checks

- **Solid and Blood.** In `web/src/lib/api.ts:5–6,26`, `listTodos` uses
  `request` to send `GET /api/todos`. In `server/src/api.blood:35`,
  `Api.routes` registers the route as `LIST_TODOS`. The calls at lines 50,
  76 and 94 lead from `Api.handle` through `answer` and `answer_user` to
  `list_todos` in `server/src/todos.blood:29`. The scanner recorded the
  Blood calls with their callers. It cannot prove the HTTP connection.
- **Three.js and Blood.** In `src/engine.ts:73,78`, the engine calls
  `pw_build` and `pw_run`. The exports in `engine/exports.blood:4–5,12–13`
  call `build_city` and `step`. Neither the WebAssembly binding nor the
  package's `world.root` library entry establishes a program.
- **Thorn.** The unmarked `main` in `cli/main.blood:3` is a program.
  Its call to `thorn.helper` at line 5 stays unresolved even though
  `src/runner.blood:333` declares a function with that name.
- **Blood.** The scanner found `blood.drive.main` at
  `compiler/drive/cli.blood:931` and its call to `worker_main` at line 935.
  It read tagged SQL strings and skipped the `Migration` record in
  `releases/migrations/to-0.0.24.blood` when assigning Code owners.
