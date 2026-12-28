---
id: TASK-737
title: Print a flow's numbered steps with groma view <flow-id> --plain
status: Done
assignee:
  - '@claude'
created_date: '2026-12-15T22:31:50Z'
updated_date: '2026-12-15T23:21:59Z'
field_updated_at:
  status: '2026-12-15T23:08:08.589Z'
  assignee: '2026-12-15T22:37:30.842Z'
  content: '2026-12-15T23:21:59.304Z'
labels: []
dependencies: []
references:
  - architecture-view-model
  - cli-commands
modified_files:
  - src/plain-world.ts
  - test-bun/plain-view.test.ts
  - src/cli.ts
  - docs/agent-instructions/inspect.md
  - docs/product-model.md
type: bug
ordinal: 770000
workflow_history:
  - at: '2026-12-15T22:31:51Z'
    status: To Do
  - at: '2026-12-15T22:37:30Z'
    from: To Do
    status: In Progress
  - at: '2026-12-15T23:08:07Z'
    checked: {ac: [1, 2, 3, 4, 5], dod: [1, 2, 3, 4]}
  - at: '2026-12-15T23:08:08Z'
    from: In Progress
    status: Done
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
`groma view <flow-id> --plain` prints the flow's raw Markdown: frontmatter and a table of relative `../../` links. `--plain` is ignored for flows, although it gives a readable answer for elements. Backlog.md's shipped guide sends agents to `groma view <id> --plain`, and tasks reference flow IDs. An agent then reads paths instead of the step sequence the map shows.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 `groma view <flow-id> --plain` prints the flow's title, overview and its steps numbered in order, each as source and target element IDs with the action, without frontmatter or link paths.
- [x] #2 This works for a single-project flow, a superproject root flow and a mounted project's flow addressed by qualified ID.
- [x] #3 The step list follows the existing `--max-count`, `--skip` and `--count` window.
- [x] #4 Without `--plain` the command still prints the complete Markdown record.
- [x] #5 `groma view --help` and the inspect guide describe the flow output.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 Acceptance criteria have objective verification evidence.
- [x] #2 Relevant checks pass and changes remain task-scoped.
- [x] #3 Public contracts or documentation are updated when behavior changes.
- [x] #4 Implementation Plan reflects the final approach; correction history and verification are recorded in Implementation Notes.
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. In src/plain-world.ts add formatPlainFlow: a Flow block (`<id>  flow  <title>`, `description:` when the flow has one, and the overview), then a Steps section numbered by position in the flow, one `n. source -> target | action` line per step from the resolved model.flows. The numbers are set before paging, so the existing pagedAnswer window (--max-count, --skip, --count) pages the steps and later pages keep the flow's numbering.
2. Route plain targets through one helper, plainModelAnswer(model, target, window), used by both the single-project and the superproject branch of renderPlainRecord: an element answers with its drill-down, a flow with formatPlainFlow. At a superproject root this answers root flows and mounted flows the combined map shows with the combined map's qualified IDs, like elements; a qualified flow the combined map does not show keeps today's route to its own project, which answers with that project's IDs. Without --plain every record stays Markdown.
3. Help and docs: the --plain option text in src/cli.ts (one line), docs/agent-instructions/inspect.md (command table, step line format with one sentence on following a project's local IDs with --in, paging note), docs/product-model.md.
4. Tests in test-bun/plain-view.test.ts:
   - Single project (rule: AC1, AC3, AC4; reproduced failure: the flow prints raw Markdown). Wrong results caught: frontmatter or link paths instead of step IDs, a lost description, steps out of order or unnumbered, numbering restarting on a later page, Markdown lost without --plain. Gap: no test renders a flow through renderPlainRecord. Smallest test: process-request in test/fixtures/flows, plain and not plain, and one skipped page.
   - Superproject (rule: AC2). Wrong results caught: a root flow still printing Markdown (separate branch), a mounted flow addressed by qualified ID printing Markdown or IDs that do not exist at the root. Gap: no plain test at a superproject. Smallest test: a temporary superproject that mounts a copy of test/fixtures/flows and adds one root flow with groma add flow (writes.add), then views both flows.
5. bun run check, codehygiene on changed lines, manual check in a copy of the playground (single project, root flow, qualified mounted flow, window, Markdown without --plain).
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Reproduced on a copy of the playground: `groma view complete-a-storefront-purchase --plain` printed the frontmatter and the table of ../../ links.

Implemented formatPlainFlow and plainModelAnswer in src/plain-world.ts. Both branches of renderPlainRecord answer plain element and flow targets from the loaded model, so model.flows supplies the resolved steps and nothing parses the flow again. Routine choices: the head shows `<id>  flow  <title>` and the overview (description and tags stay in the Markdown record, as the criteria name title, overview and steps); no closing command line. At a superproject root a qualified flow that the combined map shows prints the combined map's IDs, like a qualified element; a mounted flow that the combined map leaves out (the playground's mounted flows end at externals the root replaces with mounted projects) keeps today's route to its own project and prints that project's IDs.

Verification: both new tests in test-bun/plain-view.test.ts fail with src/plain-world.ts stashed (raw Markdown) and pass with it. Playground copy: root flow prints 8 numbered steps with qualified IDs; `storefront-web::place-an-order-from-the-cart --plain` prints 3 numbered steps; `--skip 5 --max-count 2` prints steps 6-7 with the Next footer; `--count` prints 8; without --plain the Markdown record is unchanged; a single project (commerce/checkout-api) prints 5 numbered steps. `groma view --help` and `groma agent-instructions inspect` show the new text. `groma scan` caused no groma/ change. codehygiene: no findings on src/plain-world.ts, src/cli.ts, test-bun/plain-view.test.ts.

bun run check: the first run hung for over 20 minutes in test-bun/csharp-process.test.ts (a busy event loop in the test that writes 2 MB to a worker that exits at once, while other agents ran suites on the same machine); that file passes alone in 1 s and does not touch plain view. I stopped my run; the second full run passed (Biome lint with 2 existing warnings in other files, types, 29 Node tests, 1005 Bun tests pass, 0 fail).

Review fixes: the Flow block now prints `description: <text>` when the flow has one, like the element view, because the TUI details pane, the web flow reader and the Markdown that --plain used to print all show it; tags stay out. The first plain-view test asserts the fixture flow's description line. The inspect guide gains one sentence: at a superproject root, a `<key>::<id>` target that the combined map does not show answers with that project's local IDs, which `groma --in <key> view <id> --plain` follows (checked on the playground copy: `groma view cartdrawer --plain` at the root fails with unknown target, `groma --in storefront-web view cartdrawer --plain` answers). How IDs are printed is unchanged. Rebased onto main 2151f29c (TASK-732).

After the rebase: bun run check passed (Biome lint with 2 existing warnings in other files, types, 29 Node tests, 1006 Bun tests pass, 0 fail); codehygiene found nothing in src/plain-world.ts or test-bun/plain-view.test.ts.

The inspect guide row and docs/product-model.md now name the description in the flow answer too.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
`groma view <flow-id> --plain` now prints the flow's title, description (when it has one) and overview, then its steps numbered in order as `n. source -> target | action` with element IDs, instead of the raw Markdown. The steps come from the resolved model.flows through one formatter, formatPlainFlow, which the single-project and superproject branches reach through plainModelAnswer, the same helper that answers plain element targets. The existing list window pages the steps and keeps each step's number in the flow. Without --plain the complete Markdown record is unchanged. `groma view --help`, the inspect guide and the product model describe the output; the inspect guide also says that a `<key>::<id>` target the combined map does not show answers with that project's local IDs and how to follow them with `--in`. Covered by two tests in test-bun/plain-view.test.ts (single project with description, paging and Markdown fallback; superproject root flow and a mounted flow by qualified ID), both failing before the change. Follow-up not done: `groma view <group-id> --plain` still prints the group's Markdown.
<!-- SECTION:FINAL_SUMMARY:END -->
