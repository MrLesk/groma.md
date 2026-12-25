---
id: TASK-763
title: Store each draft as one page
status: Done
assignee:
  - '@claude'
created_date: '2026-12-24T22:48:56Z'
updated_date: '2026-12-25T12:00:18Z'
field_updated_at:
  status: '2026-12-25T10:20:31.998Z'
  assignee: '2026-12-24T22:49:28.524Z'
  content: '2026-12-25T12:00:18.192Z'
labels: []
milestone: m-7
dependencies: []
references:
  - architecture-authoring
  - architecture-model
  - architecture-view-model
  - scan-reconciliation
  - cli-commands
  - instructions
  - web-editing
modified_files:
  - src/types.ts
  - src/drafts/page.ts
  - src/drafts/names.ts
  - src/drafts/new-parts.ts
  - src/drafts/resolve.ts
  - src/drafts/write-page.ts
  - src/element-links.ts
  - src/drafts/load.ts
  - src/element-children.ts
  - src/naming.ts
  - src/drafts/graph.ts
  - src/record-ids.ts
  - src/origin.ts
  - src/source-relationships.ts
  - src/relationship-markdown.ts
  - src/relationship-storage.ts
  - src/relation.ts
  - src/architecture-model.ts
  - src/architecture-reader.ts
  - src/annotate.ts
  - src/history/comparison.ts
  - src/http-relationships.ts
  - src/relationship-inference.ts
  - src/supergraph-links.ts
  - src/removable.ts
  - src/supergraph-row-blockers.ts
  - src/markdown-emitter.ts
  - src/group-upgrade.ts
  - src/drafts/part-ids.ts
  - src/supergraph-drafts.ts
  - src/supergraph-flows.ts
  - src/supergraph.ts
  - src/supergraph-authoring.ts
  - src/scanner.ts
  - src/drafts/store.ts
  - src/flow-authoring.ts
  - src/group.ts
  - src/curate-rename.ts
  - src/add.ts
  - src/edit.ts
  - src/curate.ts
  - src/relink.ts
  - src/drafts/accept.ts
  - src/drafts/take-code.ts
  - src/authoring.ts
  - src/core.ts
  - src/empty-world.ts
  - src/plain-overview.ts
  - src/plain-world.ts
  - src/project-cli.ts
  - src/remove.ts
  - src/scan-entrypoints.ts
  - src/scan-reconciler.ts
  - src/scan-renames.ts
  - src/tag-selection.ts
  - src/viewers/web/authoring.ts
  - src/viewers/web/chrome/add.ts
  - src/viewers/web/chrome/relate.ts
  - src/viewers/web/data.ts
  - src/viewers/web/editing/create.ts
  - src/viewers/web/editing/gestures.ts
  - src/viewers/web/editing/intent.ts
  - src/viewers/web/map-session.ts
  - src/viewers/web/organisms/commands.ts
  - src/viewers/web/organisms/details.ts
  - src/viewers/web/organisms/relationship-details.ts
  - src/viewers/web/organisms/writes.ts
  - src/viewers/web/page.ts
  - src/viewers/web/render.ts
  - src/viewers/web/supergraph-routes.ts
  - src/write-commands.ts
  - src/drafts/old-records.ts
  - src/drafts/progress.ts
  - src/drafts/upgrade.ts
priority: high
type: feature
ordinal: 793000
workflow_history:
  - at: '2026-12-24T22:48:58Z'
    status: To Do
  - at: '2026-12-24T22:49:28Z'
    from: To Do
    status: In Progress
  - at: '2026-12-25T10:20:20Z'
    checked: {ac: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], dod: [1, 2, 3, 4]}
  - at: '2026-12-25T10:20:31Z'
    from: In Progress
    status: Done
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
A plan is spread over many records today: a ghost file per drafted part, a tag on every part it touches, planned rows in the documents of other parts, and a draft record that holds only the outcome. Nobody can read, review, approve or drop it as one thing, and an agent needs one command per part to plan a project. Every later step of the planning update (drawing, copy and paste, building through tasks) works on one page of text per draft, so the page comes first.

The page is ordinary Markdown. Under Parts, an indented line stands on the line above it, a bold name is new and a link exists already. Text behind a link says what changes about that part, a struck link goes away, and (built) marks a part the draft asked for that exists by now. Connections and Flow sections hold lines like `Catalogue → Reviews: Shows the stars`. The frontmatter status is draft until a person approves the page, then stable.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 groma draft takes a whole page from a file or standard input and stores it as groma/drafts/<draft-id>.md: new parts as a tree with groups, parts that exist and what changes about them, connections, flows and places.
- [x] #2 Sending the same page again changes nothing, and a page with the id or title of a stored draft replaces that draft.
- [x] #3 A page Groma cannot understand stores nothing, and the answer names every such line with its number and the form that works.
- [x] #4 groma view <draft-id> prints the page. The plain overview lists every draft with its state, and drafted parts, connections, flows and groups show as drafted on the web map and in plain views under ids that tasks can reference.
- [x] #5 groma draft --approve <draft-id> approves the whole page. Changing the plan afterwards makes it a draft again. Changing only places does not.
- [x] #6 Scans never change a draft or give a found part the id of a drafted one. groma accept <part> <files or found part> gives what the scan found the id, name, text, look and surface of the drafted part and marks its line as built.
- [x] #7 The first scan of an empty project uses the system that an approved draft plans, instead of adding a second one.
- [x] #8 Drafts written by groma 1.0.0 load as pages without losing authored text, and the next write stores them that way.
- [x] #9 A draft page that no longer fits the architecture never stops the map from loading. The draft says what is wrong with it.
- [x] #10 The commands the page replaces (draft per part, draft relation, accept relation, add draft, edit --draft) and the hidden drawing tools are gone, and the Markdown contract, product model, help and agent guides describe the page.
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
1. src/drafts/ owns a draft from its page to the map, one file per step:
   - page.ts takes the lines of a page apart (form only, with line numbers). names.ts finds the parts a line names, new-parts.ts settles what a new part is, and resolve.ts reads the whole page against the architecture as it is.
   - write-page.ts writes the one stored form. part-ids.ts lists and replaces the ids on a page.
   - stored-drafts.ts reads all pages of a project, graph.ts puts what they plan on the map, progress.ts says where a draft stands.
   - store.ts stores, approves and removes a page. accept.ts turns a planned part into a part that exists, and take-code.ts moves the found files into it.
   - old-records.ts knows how groma 1.0.0 stored a draft. upgrade.ts and upgrade-superproject.ts turn those records into pages while loading. An architecture write saves them.
2. The annotated model carries every draft as data. What exists is one graph (annotateCurrentArchitecture), which every write builds on. withPlannedParts adds planned parts, connections, groups and flows with the origin draft, so the map and the plain views show them without a second path. A page that no longer fits keeps its title and says why, and plans nothing.
3. One id space: src/record-ids.ts answers which ids are taken, planned parts included. Scans, renames and new records ask it. An id belongs to the first page, in file order, that plans it.
4. CLI: groma draft [page], groma draft --approve <id>, groma accept <id> [found...], groma view <draft-id>, groma remove <draft-id>. The per-part draft command, draft and accept of relations, add draft, edit --draft and the hidden drawing tools go.
5. Scans stop matching ghosts by name. The first scan of an empty project puts what it finds on the system that an approved draft plans.
6. Renames, removals, moves and accepted parts rewrite the pages that name the part (src/relink.ts). A removal is refused while a draft needs the part, and the web map offers Remove by the same rule. A part that a draft wants to go stays on its page as ~~Name~~ (gone).
7. A superproject's drafts resolve on its combined map, like its flows (src/supergraph-drafts.ts), so its planned rows of groma 1.0.0 have a page to go to.
8. Contract, product model, guides, help and welcome text describe the page.

Tests (rule and authority: the acceptance criteria; the wrong result each one catches; the gap):
- test-bun/draft-pages.test.ts: a page in every documented form stored, read back and sent again (1, 2): a lost surface, group, id or text, or a second draft. A page with several bad lines (3): a half stored plan or an answer that names only the first line. Approval kept for places, reset for a changed plan (5). A page that no longer fits still loads the map (9). Renames and removals under a draft. Two pages that plan a part of the same name keep the ids the map shows. Nothing covered a page before.
- test-bun/draft-accept.test.ts: accept and scan (6, 7): a found part that takes over a described one, loses files or gets a drafted id; a second system after the first scan. test/accept.test.ts covered the old flip of a status and goes.
- test-bun/draft-upgrade.test.ts: groma 1.0.0 ghosts, tags, planned rows, groups and flows load as pages and are stored so by the next write (8), at a project and at a superproject root, on the new fixture test/fixtures/drafts-1.0.0.
- test-bun/plain-view.test.ts: overview, page and drafted parts in the plain view (4).
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Evidence for the criteria. "Walk" is one draft taken through its whole life on the command line in a scratch project, from standard input to an accepted part and back to a removed draft.
- 1: draft-pages "a page puts its parts, connections and flows on the map, and storing it again changes nothing" reads back parts, groups, ids, text, icons, tags, connections and flows. Walk: the page came from standard input.
- 2: the same test sends the typed page and the stored one again and finds no change. "a page with the title of a stored draft replaces it" covers the replacement. Walk: the file kept its bytes.
- 3: "a page with lines that cannot be read stores nothing and names each of them" expects exactly the wrong lines. Walk: the answer named three lines, each with the form that works, and no file appeared.
- 4: plain-view tests and the walk: the overview lists the draft with its state, groma view prints the page. On the web map drafted components, containers and connections are dashed in this change. Drafted systems and groups get their dashes with TASK-764, which rebuilds the look.
- 5: "an approval holds for the approved plan" covers a moved part, a changed plan and a page that is sent with an approved status. Walk: the same.
- 6: draft-accept tests for a scan beside a draft, an accepted component, the surfaces below it and refused names. Walk: the found file became the part with the drafted id, and its line says (built).
- 7: "the first scan of an empty project puts what it finds on the system that an approved draft plans", with an approved and an unapproved draft.
- 8: three draft-upgrade tests on records that groma 1.0.0 wrote. A project written with the published 1.0.0 also opened with its drafts as pages.
- 9: "a page that no longer fits says so and plans nothing, while the map and the other drafts stay".
- 10: the commands, src/viewers/web/editing/ and chrome/relate.ts are deleted. docs/component-markdown.md, docs/product-model.md, docs/agent-instructions/, the help and the welcome text describe the page.

Correction history:
- Storing or approving one of two pages that plan a part of the same name gave the part another id than the map showed. Every reader now goes through the pages in the order of their files.
- The removal of a draft failed while a hidden file, such as the one macOS leaves in a folder, lay beside its page. The folder now stays until it is empty.
- A flow of a superproject over a part or connection that is only planned stopped the map from loading. It now stays off the map until the part exists.
- Each of the three has a test that fails on the earlier code.
- The change was built together with TASK-764 and TASK-765 and then cut into one commit per task. Each commit was typechecked, linted, tested and scanned alone.

Reviews: one cold simplicity review and one review with the full context ran on the three tasks together, and their findings are applied.

Checks: typecheck, lint and the complete fast and Node suites ran at each of the three commits. On a heavily loaded Mac a few scanner and export tests ran into the time limit; each passes when its file runs alone. The 48 compiler and packaging test files ran on the last commit: 171 pass, 67 skipped for missing tools, 13 stopped at time limits of their own, none of them about drafts. CI has to confirm those 13.

Correction after the first review with the owner (2026-12-25): an unknown kind such as (table) became the technology of a component, and a line of the plan under a heading such as ## Components, ## Relationships or ## Flows was kept as prose, so the map did not show it. Both are refused now with the number of the line. The parentheses of a new part start with its kind. The test "a page with lines that cannot be read stores nothing and names each of them" covers both and fails on the earlier code. Every page stored during the work on tasks 763 to 765 still reads without a problem.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
A draft is one Markdown page, groma/drafts/<draft-id>.md, from which Groma draws a whole plan: parts as a tree, what changes about parts that exist, connections and flows. groma draft stores a page from a file or standard input, names every line it cannot read, and approves a page with --approve. groma accept turns a planned part into a real one with the found code. Scans never touch a draft. Drafts written by groma 1.0.0 become pages when they are loaded.

Verified by the draft, scan, view and superproject tests, by one draft taken through its whole life on the command line, and by a project written with groma 1.0.0.

Risk: this replaces the old draft commands and records without an alias. Pages of the old kind are converted, and scripts that called groma draft with single parts have to send a page.
<!-- SECTION:FINAL_SUMMARY:END -->
