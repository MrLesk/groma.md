---
id: TASK-689
title: Open several projects from one groma web
status: Done
assignee:
  - '@claude'
created_date: '2026-11-30T21:35:00Z'
updated_date: '2026-12-06T09:24:00Z'
labels: []
dependencies: []
references:
  - src/cli.ts
  - src/viewers/web/server.ts
  - src/viewers/web/map-session.ts
  - src/viewers/web/data.ts
  - src/viewers/web/revision/control.ts
  - docs/viewers/web/index.md
  - https://github.com/MrLesk/groma.md/issues/171
modified_files:
  - src/viewers/web/workspace/file.ts
  - src/viewers/web/project-site.ts
  - src/viewers/web/server.ts
  - src/viewers/web/map-session.ts
  - src/viewers/web/payload.ts
  - src/viewers/web/data.ts
  - src/viewers/web/startup/page.ts
  - src/viewers/web/startup/restore.ts
  - src/viewers/web/startup/plugins.ts
  - src/viewers/web/url.ts
  - src/viewers/web/revision/control.ts
  - src/viewers/web/atoms/chrome.ts
  - src/viewers/web/page.ts
  - src/viewers/web/revision/view.ts
  - src/viewers/web/atoms/theme.ts
  - src/viewers/web/chrome/theme-control.ts
  - src/viewers/web/workspace/page.ts
  - src/viewers/web/workspace/server.ts
  - src/config.ts
  - src/cli.ts
  - test/fixtures/workspace/first/groma/project.md
  - test/fixtures/workspace/first/groma/index.md
  - test/fixtures/workspace/first/groma/systems/app/system.md
  - test/fixtures/workspace/second/groma/project.md
  - test/fixtures/workspace/second/groma/index.md
  - test/fixtures/workspace/second/groma/systems/app/system.md
  - test-bun/web-workspace.test.ts
  - docs/viewers/web/index.md
  - docs/index.md
  - docs/product-model.md
  - docs/config.md
  - groma/systems/groma-md/containers/cli/components/web-server.md
  - groma/systems/groma-md/containers/cli/components/scanner-session.md
  - src/viewers/web/workspace/mount.ts
type: feature
ordinal: 724000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
`groma web` serves one project: the folder it is started in. People who keep a map in several repositories, as separate checkouts or as submodules of a git superproject, run one server per project on separate ports and have no single place to move between them. The nearest public request is GitHub issue 171 (git superprojects); this task does not give that request its one map across submodules.

Decided by Alex on 2026-11-30, in his words:
- Reference: "Have a look at the work happening on backlog.md web redesign and workspace multirepo/multiproject feature. I want to achieve something similar in groma.md."
- Start: "What happen if someone starts from a single project? I think it should load the current view. If one starts from the super/workspace folder then it will pick up the workspace configuration and load configured projects."
- History: "Maybe we can select a project in the git history when using multi project view."

Chosen by the implementer and not confirmed by Alex: the file name `groma-workspace.json` and its shape; addresses under `/projects/<key>/`; the multi-project view as a list of projects that each open their own map, with nothing merged across projects; a project starting only when first opened; choosing a project in the revision picker opening that project with its commit list open; only `groma web` reading the file; the workspace server listening on this computer only.

Each project stays one OKF bundle in its own repository with its own git history. The workspace stores no architecture and adds no C4 element.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 groma web started in a folder that holds groma-workspace.json serves every project the file lists from one address
- [x] #2 groma web started in a folder without that file opens that one project as before and never reads a workspace file from a parent folder
- [x] #3 The workspace file names each project by a lowercase kebab-case key that starts with a letter and the path of its folder, relative to the file or absolute, and an invalid file stops the start with a message that names the problem
- [x] #4 The root address shows the multi-project view: one row per listed project with its title, description and path in the order of the file, and a project whose folder is missing shows that without hiding the others
- [x] #5 Each project opens under /projects/<key>/ with its own map, setup, plugin restore, live updates, reads and writes, and two projects with equal element IDs never mix
- [x] #6 A project scans, watches and reads its work source only after its address is first opened
- [x] #7 Every page of a project served from a workspace, also setup and a failed opening, links back to the multi-project view
- [x] #8 In the multi-project view the revision picker asks for the project first, opens that project with its commit list open, and a chosen commit shows that project alone; the multi-project view itself always shows the present
- [x] #9 The workspace server listens on this computer only
- [x] #10 The web viewer documentation describes the workspace file, the start rule, the addresses and the history rule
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
1. Workspace file: `src/viewers/web/workspace/file.ts` reads `groma-workspace.json` in a folder, shaped `{ "projects": { "<key>": "<path>" } }`. Keys are lowercase kebab-case so an address carries them unchanged. Paths resolve against the file's folder. Errors name the file and the problem. Two keys for one folder are refused, because two servers would scan and write one map. The reader lives with the web viewer because only `groma web` reads the file.
2. Web server: `startWebViewer` keeps the listener; the per-project part (setup, plugin restore, map session) is one project site (`src/viewers/web/project-site.ts`) with `fetch`, `open` and `close`. A site takes an optional mount (the path it is served under and the address of the multi-project view), and its pages use relative addresses, so the same site works at `/` and under `/projects/<key>/`.
3. Workspace server (`src/viewers/web/workspace/server.ts`): one listener on this computer only. `/` is the multi-project view. `/projects/<key>/...` goes to that project's site, created by the first request for it.
4. Multi-project view (`src/viewers/web/workspace/page.ts`): a server-rendered list with each project's title, description and path, under the same header as the map page. Its revision field lists the projects; an entry opens the project with the `revisions` URL parameter, which opens the commit list there.
5. Map page: the lockup and the word Projects are one link back to the multi-project view when the project is served from a workspace (the word gives way in a narrow header), and the `revisions` parameter opens the revision picker.
6. CLI: `groma web` reads the workspace file of the current folder and starts the workspace server when the file exists.
7. Shared pieces moved to atoms so both pages use one definition: the header frame, the control icon size, the narrow-header width, the chrome sizes and motion, the bundled-theme styles and the saved-theme script.
8. Docs: web viewer page (Several projects, URL parameter, header), docs index, product model, config (webHost).
9. Tests. Authority for both: this task's acceptance criteria, which restate Alex's decisions of 2026-11-30. (a) Workspace file rules through `readWorkspace`, the entry of the rule: the wrong results are a key that breaks an address (a regular expression decides it), two keys for one folder being accepted, and a parent folder's file being read; nothing covered the file. cccc scores of the reader's functions are 1 to 5, so no helper is tested on its own. (b) Workspace server flow over two minimal fixture projects that share the system id `app`: the wrong results are a request for one project answered from the other, a project page without the way back, and an address without its trailing slash reaching nothing; existing server tests start one project only. No automated test for the late start of a project: nothing observable separates it from an early start without a race, so it is checked by hand.

10. Review fix (2026-12-06). A listed folder that cannot be opened as a project, such as one that holds both `groma/` and `.groma/`, gets a site that answers every address with the reason and the link back: `unopenedProjectSite` in `src/viewers/web/project-site.ts`, used by the workspace server when creating the site of a project fails. Test (c), added to the server flow test. Authority: acceptance criterion 7 and the failure the pull request review reproduced. Wrong result: the address answers with the server's own error page, which has no link back. Gap: the flow test opened only folders that open, so it gains one folder with both map folders and one assertion. It failed before the fix.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Validation (2026-11-30). Live walk in the browser on copies of four local projects and of ten open source repositories (Prometheus, Alertmanager, Jellyfin, Jellyfin Web, Synapse, Element Web, Bitwarden server and clients, pi, DevoxxGenie): the list, setup and the plugin step under a project address (seven repositories set up this way, 6 to 95 s each), a saved edit (`POST /projects/shop/edit`), live updates, history from the list (554 commits listed 3.4 s after choosing the project, a past commit shown read-only in 2.8 s), the link back from the map, setup and failed-opening pages, light and dark, 900 to 1440 px wide. A project alone on its server: the computed styles of 17 header and pane selectors are identical to main at two widths. Late start of a project: the workspace server idles at 101 MB with ten listed projects, and the folders of projects that were never opened stayed untouched; there is no automated test, because nothing observable separates a late start from an early one without a race. An invalid workspace file stops `groma web` with exit code 1 and a message that names the key, the JSON error or the two keys of one folder.

Reviews. The full-context review found no wrong result. The cold review found two gaps, both fixed: setup, loading and failed-opening pages had no link back, and a number-only key reordered the list (a key now starts with a letter). Tidy-ups applied from both: one owner each for the icon maker, the graph paper, the open-field ring and the header row; the names `pathInProject`, `workspaceUrl`, `readProjectRow` and `renderProjectRow`; `openMap` no longer writes `preparing`; test anchors that do not freeze wording. Kept against the cold review: the project description on a row (now named in the criterion) and the rule that a folder is listed once, without the symbolic-link half.

Known limits. Every opened project stays in memory until the server stops. The memory is that of each project's own scan: Bitwarden clients needs about 11 GB alone and in the workspace alike, Element Web about 2 GB. The web commit list offers commits from before a project had a map; choosing one shows "Cannot open this revision", as on main. The authored relationship row "Reports startup progress" of the web host component still names `server.ts`; the CLI cannot re-point a current row. A browser address with a leading slash works for a project alone and fails in a workspace; the rule is stated on `WorkspaceMount` and nothing enforces it.

Pull request review (2026-12-06). The automated review found that a listed folder holding both `groma/` and `.groma/` answered with the server's own error page and no link back. Criterion 7 was checked on 2026-11-30 without this case, so it did not fully hold then. Reproduced on a scratch workspace, fixed, and covered by the flow test. The page is the existing failed-opening page. As after every failed opening, the folder is read again only when `groma web` starts again, which the page says; the review also asked for a new attempt without a restart, and that was not built, because no failed opening does it.

Merge with main (2026-12-06). Main changed the web host record. Its record was taken, the five files of this task were folded in again with `groma edit web-server --combine`, and the several-projects sentence was added to its overview. `bun run check` on the merged tree: 1030 tests, 963 pass, 67 skipped, 0 fail.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
`groma web` started in a folder that holds `groma-workspace.json` now serves every project the file lists from one address: the list of projects at `/`, and each project under `/projects/<key>/` with its own map, setup and history. A folder without the file opens its one project as before.

How it is built. The part of the web server that belongs to one project (setup, plugin restore, map session) is a project site, `src/viewers/web/project-site.ts`. `startWebViewer` serves one site at the root. The workspace server, `src/viewers/web/workspace/server.ts`, creates a site per project on the first request for it and gives it a mount: the path it is served under and the address of the list. Pages reach their project by relative addresses and handlers match `pathInProject`, so one site works in both places.

Verification. `bun run check` passes: 1030 tests, 963 pass, 67 skipped, 0 fail. Two tests cover the workspace file rules and the server flow over two fixture projects with equal element IDs. Walked live on copies of ten open source repositories: the list, setup under a project address, each map, history from the list and the link back. A project alone on its server has the header and pane styles of main.

Limits. Nothing is joined across projects, so this is not the one map across submodules that GitHub issue 171 asks for. Every opened project stays in memory until the server stops. Only `groma web` reads the workspace file. The choices the description lists as not confirmed still await review by Alex.

Update 2026-12-06. After the pull request review, a listed folder that cannot be opened as a project shows the failed-opening page with the link back, where it showed the server's own error page before. Main is merged in and `bun run check` passes on the result: 1030 tests, 963 pass, 67 skipped, 0 fail.
<!-- SECTION:FINAL_SUMMARY:END -->
