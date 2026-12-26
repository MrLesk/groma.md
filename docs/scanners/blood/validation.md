# Blood scanner validation

Groma 1.0.0 on macOS arm64 scanned 3,959 Blood source files in nine
repositories. These runs used local builds of `@groma/scanner-blood` 0.1.0,
`@groma/scanner-typescript` 0.2.8 and `@groma/scanner-swift` 0.2.4.
Each scanner used its default selection. Blood selected `**/*.blood`
with the exclusions in its manifest.

## Repositories

The counts distinguish selected inputs (including manifests) from source
files that received a Code owner. The last column counts Blood programs.

| Repository and revision | Blood inputs | Blood files | Other source files | Programs |
| --- | ---: | ---: | ---: | ---: |
| [benzend/blood-solid-starter](https://github.com/benzend/blood-solid-starter/tree/40dc8f07a1eb5b15509a550886f688e93558cb70) | 13 | 12 | 11 TypeScript | 1 |
| [Taskmaster-1/parallel-worlds](https://github.com/Taskmaster-1/parallel-worlds/tree/b5dc0917e50920860ae81ff2610ff434db9b0626) | 7 | 6 | 13 TypeScript | 0 |
| [anomalyco/thorn](https://github.com/anomalyco/thorn/tree/09cbc7b63f8d21a33768423d40206fd404f372fa) | 35 | 30 | — | 2 |
| [anomalyco/blood](https://github.com/anomalyco/blood/tree/41b020de0f8213cccfbd1d538d937ca0eb4b9c1a) | 3,690 | 3,493 | — | 73 |
| [mortezaom/bloodfetch](https://github.com/mortezaom/bloodfetch/tree/153f47f0a0e0ad45a2376c4430056673bf10479d) | 7 | 6 | — | 1 |
| [AndreaGriffiths11/blood-mcp](https://github.com/AndreaGriffiths11/blood-mcp/tree/77536622ac77882fbf6761757a8309004bafe58b) | 9 | 6 | — | 3 |
| [ngutman/diskpulse](https://github.com/ngutman/diskpulse/tree/122b677365e32a73e443b9c65dec88ac34e7e985) | 8 | 7 | 59 Swift | 1 |
| [BenGFly/retina](https://github.com/BenGFly/retina/tree/910a65e97e3243ddb0aaeb0ca5c5aa2b485170eb) | 109 | 108 | — | 27 |
| [ryanmiville/bloodtype](https://github.com/ryanmiville/bloodtype/tree/d6a163a47b2cd7c2b6eaa50ace7b3d3b68f0bf41) | 309 | 291 | 2 TypeScript | 2 |

To repeat the check in a fresh checkout, run `groma scanner discover`,
initialize a map, add the built packages, run `groma scanner check` and
scan twice.
No application dependencies were installed and no application was built
or run. Blood passed readiness. The TypeScript scanner checks compatibility
during the scan.

Every source file had one owner. Architecture Markdown was byte-identical
on the second scan, including IDs and relationships. Project source
stayed unchanged. Each scanner supplied Code outlines in the mixed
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
- **Bloodfetch.** The `main` at `main.blood:89` owns the calls to
  `read_system` and `render` at lines 96 and 98.
- **Blood MCP.** The three package roots have independent programs.
  The server at `main.blood:729` calls `serve`. The demo at
  `examples/demo/main.blood:197` and banner tool at
  `tools/banner/main.blood:431` retain their own entry files.
- **DiskPulse.** In `Sources/DiskPulseCore/Classification/RuleEngine.swift:38`,
  Swift calls `dp_blood_classify_node_json`. The matching export in
  `BloodCore/src/diskpulse_blood.blood:149–158` calls `classify_node`.
  The native link stays unresolved. Only the benchmark in
  `BloodCore/src/bench_main.blood:19` supplies a Blood program.
- **Retina.** The 27 program files match the 27 public `main` declarations
  in selected source. For example, `src/cortos/camaleon.blood:216–218`
  supplies `cortos.camaleon.main` and its call to `args`.
- **Blood Type.** The outline places `LocalTime.near` at
  `app/tasks.blood:345`. A new line starting with `-1` at line 352 starts
  a separate match case. In `libs/ai/bridge.blood:103–112`, `Server.call`
  asks `Server.rpc` to send `POST /api/rpc/bloodtype.mcp/call`.
  The TypeScript plugin registers the handler in
  `resources/opencode/bloodtype-mcp.ts:55–80`. The scanner leaves this
  connection unresolved.
